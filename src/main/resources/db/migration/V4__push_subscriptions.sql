-- ============================================================
-- V4: Web Push subscriptions. One row per browser/device that
-- opted in to push notifications; rows are removed when the
-- push service reports the subscription is gone (404/410) or
-- the user unsubscribes.
-- ============================================================

CREATE TABLE push_subscriptions (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint    VARCHAR(2000) NOT NULL,
    p256dh      VARCHAR(500) NOT NULL,
    auth        VARCHAR(500) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- an endpoint identifies one browser subscription globally
CREATE UNIQUE INDEX uk_push_subscriptions_endpoint ON push_subscriptions (endpoint);
CREATE INDEX idx_push_subscriptions_user ON push_subscriptions (user_id);
