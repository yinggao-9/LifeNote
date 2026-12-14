package come.ying.lifenote.repository;

import come.ying.lifenote.common.enums.TaskStatus;
import come.ying.lifenote.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TaskRepository extends JpaRepository<Task, UUID> {

    /** Calendar and list: a date range (from == to means a single day). */
    List<Task> findByUserIdAndDueDateBetweenOrderByDueDateAscDueTimeAsc(
            UUID userId, LocalDate from, LocalDate to);

    /**
     * Text search over title and notes. All filters except the owner are
     * optional: a null date/status/q simply does not constrain the query
     * (a null q becomes '' so the LIKE matches everything). The coalesce
     * form keeps every parameter in a typed position - a bare "? is null or"
     * leaves Postgres unable to infer the parameter type.
     */
    @Query("""
            select t from Task t
             where t.userId = :userId
               and t.dueDate >= coalesce(:from, t.dueDate)
               and t.dueDate <= coalesce(:to, t.dueDate)
               and t.status = coalesce(:status, t.status)
               and (lower(t.title) like lower(concat('%', coalesce(:q, ''), '%'))
                    or lower(coalesce(t.notes, '')) like lower(concat('%', coalesce(:q, ''), '%')))
             order by t.dueDate asc, t.dueTime asc
            """)
    List<Task> search(@Param("userId") UUID userId,
                      @Param("from") LocalDate from,
                      @Param("to") LocalDate to,
                      @Param("status") TaskStatus status,
                      @Param("q") String q);

    Optional<Task> findByIdAndUserId(UUID id, UUID userId);

    /** Scheduler: tasks still open on one exact day, any owner (filtered per user later). */
    List<Task> findByStatusAndDueDateBetween(TaskStatus status, LocalDate from, LocalDate to);

    /** Scheduler: one user's open tasks for the evening digest. */
    List<Task> findByUserIdAndDueDateAndStatus(UUID userId, LocalDate dueDate, TaskStatus status);
}
