package come.ying.lifenote.service;

import come.ying.lifenote.common.enums.ReminderType;
import come.ying.lifenote.common.enums.TaskStatus;
import come.ying.lifenote.dto.response.ReminderResponse;
import come.ying.lifenote.entity.Reminder;
import come.ying.lifenote.entity.Task;
import come.ying.lifenote.entity.UserSetting;
import come.ying.lifenote.exception.BusinessException;
import come.ying.lifenote.repository.ReminderRepository;
import come.ying.lifenote.repository.TaskRepository;
import come.ying.lifenote.repository.UserSettingsRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Creates reminders (called by the scheduler) and serves the bell panel API.
 * Generation is idempotent: the exists-check plus the partial unique indexes
 * in V3 guarantee one row per task/day no matter how often a job runs.
 */
@Slf4j
@Service
public class ReminderService {

    private final ReminderRepository reminderRepository;
    private final TaskRepository taskRepository;
    private final UserSettingsRepository settingsRepository;
    private final ReminderEmailService emailService;
    private final WebPushService webPushService;

    public ReminderService(ReminderRepository reminderRepository,
                           TaskRepository taskRepository,
                           UserSettingsRepository settingsRepository,
                           ReminderEmailService emailService,
                           WebPushService webPushService) {
        this.reminderRepository = reminderRepository;
        this.taskRepository = taskRepository;
        this.settingsRepository = settingsRepository;
        this.emailService = emailService;
        this.webPushService = webPushService;
    }

    // ---------- API ----------

    public List<ReminderResponse> list(UUID userId, boolean unreadOnly) {
        List<Reminder> rows = unreadOnly
                ? reminderRepository.findByUserIdAndReadFalseOrderByCreatedAtDesc(userId)
                : reminderRepository.findByUserIdOrderByReadAscCreatedAtDesc(userId);
        return rows.stream().map(ReminderResponse::from).toList();
    }

    /** Marks one reminder read; a miss means "not yours or not there", both answer 1301. */
    public void markRead(UUID userId, UUID reminderId) {
        Reminder reminder = reminderRepository.findById(reminderId)
                .filter(r -> userId.equals(r.getUserId()))
                .orElseThrow(() -> new BusinessException(1301, "Reminder not found."));
        reminder.setRead(true);
        reminderRepository.save(reminder);
    }

    // ---------- scheduler entry points ----------

    /**
     * Deadline pass: every TODO task that is "tomorrow" in its owner's time zone
     * gets one DEADLINE reminder. The candidate window is wider than one day
     * because users sit in different zones around the clock.
     */
    public void generateDeadlineReminders() {
        LocalDate utcToday = LocalDate.now(ZoneId.of("UTC"));
        List<Task> candidates = taskRepository.findByStatusAndDueDateBetween(
                TaskStatus.TODO, utcToday.minusDays(1), utcToday.plusDays(2));
        if (candidates.isEmpty()) {
            return;
        }
        Map<UUID, UserSetting> settings = settingsFor(candidates.stream()
                .map(Task::getUserId).collect(Collectors.toSet()));

        int created = 0;
        for (Task task : candidates) {
            UserSetting setting = settings.get(task.getUserId());
            LocalDate localToday = LocalDate.now(zoneOf(setting));
            if (!task.getDueDate().equals(localToday.plusDays(1))) {
                continue;
            }
            if (reminderRepository.existsByUserIdAndTaskIdAndRemindForDateAndType(
                    task.getUserId(), task.getId(), task.getDueDate(), ReminderType.DEADLINE)) {
                continue;
            }
            Reminder reminder = new Reminder();
            reminder.setUserId(task.getUserId());
            reminder.setTaskId(task.getId());
            reminder.setType(ReminderType.DEADLINE);
            reminder.setRemindForDate(task.getDueDate());
            reminder.setTitle(truncate("Due tomorrow: " + task.getTitle(), 200));
            reminder.setBody(deadlineBody(task));
            reminder.setRead(false);
            reminderRepository.save(reminder);
            emailService.send(reminder);
            webPushService.send(reminder);
            created++;
        }
        if (created > 0) {
            log.info("created {} deadline reminder(s)", created);
        }
    }

    /**
     * Evening pass: runs every minute and fires for a user once the clock in
     * their zone has reached their configured eveningReminderTime. Matching
     * is "at or after" on purpose: if the server missed the exact minute
     * (restart, slow tick, downtime) the digest is created on the next run,
     * so every day still gets exactly one row (deduped below).
     *
     * The nudge only fires when something is actually open - tasks due today
     * plus anything overdue that may have been forgotten or never marked
     * done. Quiet days stay quiet. The message is deliberately short: the
     * point is a push/email linking back to the app, not an in-app list.
     */
    public void generateEveningReminders() {
        for (UserSetting setting : settingsRepository.findAll()) {
            LocalTime now = LocalTime.now(zoneOf(setting)).withSecond(0).withNano(0);
            if (now.isBefore(setting.getEveningReminderTime().withSecond(0).withNano(0))) {
                continue;
            }
            LocalDate localToday = LocalDate.now(zoneOf(setting));
            UUID userId = setting.getId();
            if (reminderRepository.existsByUserIdAndRemindForDateAndType(
                    userId, localToday, ReminderType.EVENING)) {
                continue;
            }
            List<Task> open = taskRepository.findByUserIdAndStatusAndDueDateLessThanEqualOrderByDueDateAsc(
                    userId, TaskStatus.TODO, localToday);
            if (open.isEmpty()) {
                continue;
            }
            long overdue = open.stream().filter(t -> t.getDueDate().isBefore(localToday)).count();

            Reminder reminder = new Reminder();
            reminder.setUserId(userId);
            reminder.setTaskId(null);
            reminder.setType(ReminderType.EVENING);
            reminder.setRemindForDate(localToday);
            reminder.setTitle(truncate("You still have unfinished tasks", 200));
            reminder.setBody(eveningBody(open.size(), overdue));
            reminder.setRead(false);
            reminderRepository.save(reminder);
            emailService.send(reminder);
            webPushService.send(reminder);
            log.info("created evening reminder for {}", userId);
        }
    }

    // ---------- helpers ----------

    private static String deadlineBody(Task task) {
        StringBuilder body = new StringBuilder();
        body.append("Due: ").append(task.getDueDate());
        if (task.getDueTime() != null) {
            body.append(' ').append(task.getDueTime());
        }
        body.append('\n');
        if (task.getPlace() != null && !task.getPlace().isBlank()) {
            body.append("Place: ").append(task.getPlace()).append('\n');
        }
        if (task.getDocumentsToBring() != null && !task.getDocumentsToBring().isEmpty()) {
            body.append("Bring: ").append(String.join(", ", task.getDocumentsToBring())).append('\n');
        }
        if (task.getNotes() != null && !task.getNotes().isBlank()) {
            body.append(task.getNotes());
        }
        return body.toString().stripTrailing();
    }

    private static String eveningBody(int openCount, long overdueCount) {
        StringBuilder body = new StringBuilder("You have ")
                .append(openCount)
                .append(" unfinished task").append(openCount == 1 ? "" : "s");
        if (overdueCount > 0) {
            body.append(" (").append(overdueCount).append(" overdue)");
        }
        body.append(". Open LifeNote to review them.");
        return body.toString();
    }

    private Map<UUID, UserSetting> settingsFor(Set<UUID> userIds) {
        return settingsRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(UserSetting::getId, Function.identity()));
    }

    private static ZoneId zoneOf(UserSetting setting) {
        if (setting == null) {
            return ZoneId.of("UTC");
        }
        try {
            return ZoneId.of(setting.getTimeZone());
        } catch (DateTimeException e) {
            // settings are validated on write, but a bad row must not kill the job
            return ZoneId.of("UTC");
        }
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }
}
