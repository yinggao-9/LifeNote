package come.ying.lifenote.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

/**
 * One browser/device that opted in to Web Push. The endpoint plus the two
 * encryption keys come straight from the PushSubscription JSON the browser
 * hands us; the push service needs them verbatim to encrypt the payload.
 */
@Getter
@Setter
@Entity
@Table(name = "push_subscriptions")
public class PushSubscription {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(nullable = false)
    private UUID id;

    @NotNull
    @Column(name = "user_id", nullable = false)
    private UUID userId;

    /** Push service URL of the browser subscription; globally unique. */
    @NotNull
    @Size(max = 2000)
    @Column(nullable = false, length = 2000)
    private String endpoint;

    /** Base64url ECDH public key of the browser. */
    @NotNull
    @Size(max = 500)
    @Column(nullable = false, length = 500)
    private String p256dh;

    /** Base64url auth secret of the browser. */
    @NotNull
    @Size(max = 500)
    @Column(nullable = false, length = 500)
    private String auth;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
