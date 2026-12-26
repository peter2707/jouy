# Product brief

Stage 1 is a website where people in Cambodia post small jobs and nearby workers offer to do them.
It is also a portfolio project, so every choice should be one I can explain to a cloud or security
interviewer.

## Who uses it

- **Posters:** households and small businesses who need a job done, such as cleaning, repairs,
  moving, delivery or tutoring.
- **Workers:** local people who offer those services and want more customers nearby.
- **Both:** one account can post tasks and make offers.

## What people use today

- **Facebook, Telegram and friends:** free, and what most people know.
- **Booking apps in Phnom Penh,** such as [bEasy](https://beasy.info/en) for cleaning and
  [Orkun](https://apps.apple.com/us/app/orkun-app-home-services/id1630131873) for cleaning, repairs and
  moving. People book a service and don't compare offers.
- **[Mojob](https://b2b-asianews.com/news/mojob-cambodia-launches-on-demand-handyman-mobile-app/),** a
  handyman marketplace that launched in 2019. It may no longer be running.
- **[CamGig](https://giggygo.com/en/),** where businesses post short jobs and workers apply.

Jouy is different because people post a job at home and compare offers from nearby workers. A quick search
in December 2026 found no active local app that does this. That may be a gap, or a sign that it is hard to
make work, so it still has to be tested with real people.

## The five core actions

| #   | Action          | Who                        | What happens                                                                                   |
| --- | --------------- | -------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | Post a task     | Poster                     | Title, description, category, budget in US dollars or riel, location and up to 5 photos. Open. |
| 2   | Make an offer   | Worker                     | A price and a short message on an open task. The worker can withdraw it while it is pending.   |
| 3   | Accept an offer | Poster                     | One offer is accepted, the rest are declined, and the task is assigned.                        |
| 4   | Message         | Poster and accepted worker | Simple messages on the task page. The page refreshes to show new ones.                         |
| 5   | Review          | Poster and accepted worker | After the poster marks the task complete, each rates the other 1 to 5 with a comment.          |

Before anything else, a visitor picks a language (Khmer, English or Chinese) and then a country, so
nobody has to read a language they don't know. Cambodia is the only country for now.

Around these sit sign-up and sign-in with email, a worker profile (skills, bio, service area), and
browsing open tasks near a location.

## Rules the API enforces

- Everyone sees a task's general area. The full address and exact pin are only for the poster, and for
  the accepted worker until the task is completed or cancelled.
- Someone who only posts tasks has no worker profile. If they switch to that later, their profile is
  hidden, not deleted.
- Profile pictures are only for signed-in people.
- Only signed-in people can open a worker's profile, and it never shows where they are or their email.
- Only the poster sees the offers on a task and accepts one.
- Only the poster and the accepted worker can message each other.
- A task can be cancelled while it is open or assigned.
- Reviews unlock once a task is completed, one each way, between those two people only.
- A worker can't make an offer on their own task.
- Someone who only posts tasks can't make an offer until they switch to doing tasks too.
- Someone who only does tasks can't post one or open My tasks until they switch to posting too. They
  can switch to only doing tasks once the tasks they posted are completed or cancelled. Switching to
  only posting works the same way for jobs they were accepted for.
- Anyone with an account can report a task or a person. Only admins read reports, and the person
  reported is never told.
- Blocking works both ways: no offers or messages between the two people.
- People can delete their account themselves. What only they had is erased. Finished jobs keep the
  other person's history, without the name, address or words of the person who left.
- People get an email about news they haven't seen in Jouy after two minutes: one per task until they
  look, never with the message text. They can turn this off.
- Each page has at most one ad, marked, after its content, and none during sign-up. An ad network's code
  can read the whole page, so it runs only on a few public pages, for people who aren't signed in, after
  they say yes.
- People see a mark on every page when an offer is accepted, or a new offer or message arrives.
- Only the poster can edit a task, and only while it is open. Workers who already made an offer are
  told it changed.
- Only the poster can delete a task, and only if no offer was ever accepted. After that it can only be
  cancelled, because the messages and reviews are also the worker's.

These checks live in the API, not only in the website, so the mobile app gets the same protection.

## Out of scope for stage 1

| Left out                            | When                                  |
| ----------------------------------- | ------------------------------------- |
| Phone number sign-in                | Stage 2                               |
| iOS and Android apps                | Stage 2                               |
| Online payments                     | After the beta                        |
| Live chat                           | Later, once simple messages work      |
| Disputes and refunds                | Later                                 |
| Admin dashboard beyond a basic list | Later                                 |
| AI features                         | Stage 4                               |
| Real people's details               | Made-up seed data only until the beta |

## Stage 1 is done when

- [ ] Someone else can sign up, post a task, receive an offer, accept it, message, mark it
      complete and leave a review on the live site.
- [ ] Every merge to main deploys automatically, with tests passing first.
- [ ] No secret appears in the code, the pipeline settings or the container settings.

## Open questions

- Product name: Jouy, from the Khmer word for "help".
- Launch area: one city first, such as Phnom Penh, or the whole country.
