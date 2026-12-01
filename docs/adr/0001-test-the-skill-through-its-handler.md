# Test the skill through its Lambda handler, with Vitest and a faked network

Tests use Vitest and enter at the exported Lambda `handler`: an Alexa request envelope goes in and a response comes out, so interceptors, localisation and handler ordering are exercised together. Only pure functions (XML parsing, speech builders) get direct unit tests. The ARPAV weather report is faked by mocking `cross-fetch` with a recorded copy of the real XML, rather than injecting a fetcher into the handlers, so production code is not reshaped for tests.

Handlers are coupled to the Alexa SDK's `HandlerInput`, which is painful to build by hand and makes per-handler tests brittle against refactors. The cost is that the fixture can drift from the live feed and must be re-recorded when ARPAV changes its format.

Tests are `*.test.ts` files next to the source, excluded from the `tsc` build, and only the `it-IT` locale is covered because it is the only one the skill declares.
