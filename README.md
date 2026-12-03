# SkillSwap

SkillSwap is a responsive, front-end prototype for trading an hour of know-how with a neighbor—no money involved. It uses plain HTML, CSS, and vanilla JavaScript, and stores your profile and swap activity in your browser's `localStorage`.

## Run it

Open `index.html` in a modern browser. No build step, package installation, or server is required. For the smoothest local development experience, you can also serve this folder with any static file server.

The profile form starts with sample details so you can explore the prototype quickly. Edit them to try different skills. Nine sample neighbors are included; two-way matches (they teach what you want to learn and want what you teach) are ranked first.

## What works in this prototype

- Create and edit a local profile.
- Browse and rank nearby sample users.
- Propose a swap with a message, suggested time, and public place.
- Accept, decline, or cancel proposals, and mark an accepted swap as completed. A clearly labeled sample invitation is added to a new profile so recipient actions can be tried locally.
- Leave a thumbs-up and short comment after a completed swap.
- Report a user (demo-only confirmation) and view practical safety tips.

All data stays in the current browser. There are no real accounts, messages, location checks, or notifications; reports and proposals are not sent to other people.

## What to build next

1. **Real accounts:** Add authentication, user-owned profiles, and secure server-side authorization.
2. **Messaging:** Store swap proposals and follow-up messages in a database, with clear consent and abuse controls.
3. **Location search:** Add an opt-in location radius and search without exposing precise home addresses.
4. **Email notifications:** Notify people about proposals, responses, and upcoming swaps, with unsubscribe controls.

Keep sample data and local storage behind a small data-access layer when introducing an API, so the interface can use a real backend without changing its matching and interaction flows.
