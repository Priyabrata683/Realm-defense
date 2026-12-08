# Lessons

<!-- Mistakes worth not repeating: what went wrong, what to do instead. -->

- A rename plus a new file at the old path in one commit loses rename tracking (blame starts over): commit the git mv on its own first.
- The sandbox blocks CDNs: browser checks should abort non-local requests and count only errors from the game's own URLs.
