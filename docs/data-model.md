# Data model

Stage 1 needs twelve PostgreSQL tables, with tasks at the centre: offers, photos, messages and
reviews all hang off a task.

```mermaid
erDiagram
  users ||--o| worker_profiles : has
  users ||--o{ tasks : posts
  categories ||--o{ tasks : groups
  tasks ||--o{ task_photos : has
  tasks ||--o{ offers : receives
  users ||--o{ offers : makes
  tasks ||--o{ messages : has
  tasks ||--o{ reviews : has
```

## Tables

| Table           | Key columns                                                                                                                                                                                      | Notes                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| users           | id, auth_subject, email, name, role (poster, worker, both), language (km, en, zh), country (KH), photo_path, email_updates, created_at                                                           | auth_subject is the user id from the sign-in provider. No password stored. Unique keys.                  |
| worker_profiles | user_id, skills, bio, service_location (PostGIS point), service_radius_km                                                                                                                        | One per worker. Skills are category slugs. The point is rounded to about 1 km and never shown to others. |
| categories      | id, slug, name_en, name_km, name_zh                                                                                                                                                              | Seeded: cleaning, repairs, moving, delivery, tutoring and so on.                                         |
| tasks           | id, poster_id, category_id, title, description, budget_amount, currency (USD, KHR), location (geography point), address_text (area), address (private), due_date, status, created_at, updated_at | GIST index on location. Index on status.                                                                 |
| task_photos     | id, task_id, blob_path, has_small, created_at                                                                                                                                                    | Up to 5 per task, checked in the API.                                                                    |
| offers          | id, task_id, worker_id, amount, currency, message, status, created_at                                                                                                                            | Unique on (task_id, worker_id).                                                                          |
| messages        | id, task_id, sender_id, body, created_at                                                                                                                                                         | Poster and accepted worker only. Index on (task_id, created_at).                                         |
| reviews         | id, task_id, reviewer_id, reviewee_id, rating (1 to 5), comment, created_at                                                                                                                      | Unique on (task_id, reviewer_id).                                                                        |
| task_seen       | task_id, user_id, seen_at                                                                                                                                                                        | How far someone has read, so new offers and messages can be marked. Primary key on both ids.             |
| task_emails     | task_id, user_id, sent_at                                                                                                                                                                        | When someone was last emailed about a task, so they get one email until they look.                       |
| blocks          | blocker_id, blocked_id, created_at                                                                                                                                                               | Two people who won't deal with each other. Primary key on both ids.                                      |
| reports         | id, reporter_id, task_id, person_id, reason, details, about, created_at, handled_at                                                                                                              | About one task or one person. Kept when either is deleted.                                               |

## Status flow

```mermaid
stateDiagram-v2
  [*] --> open
  open --> assigned: poster accepts an offer
  open --> cancelled
  assigned --> completed: poster marks it done
  assigned --> cancelled
  assigned --> open: worker deletes their account
  completed --> [*]
```

Offers move from pending to accepted, declined (when another offer is accepted) or withdrawn.
Accepting an offer changes the offer, the other offers and the task in one database transaction,
so two offers can never both be accepted.

## Money, locations and ids

- **Money:** a whole number plus a currency code. US dollars in cents, riel as whole riel.
- **Locations:** a PostGIS geography point (longitude, latitude), searched with `ST_DWithin`.
- **Ids:** UUIDs, so they can't be guessed from a URL.
- **Seed data:** made-up users, tasks and offers only until the beta.
