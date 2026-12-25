## The example app: RoomBook
Every example uses one app. **RoomBook** lets a guest find a room, choose dates, pay, and see the booking. A host lists rooms.

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript | Finds many mistakes before the code runs |
| API | Node.js 26 (LTS) + Fastify | Small and well known. Express or NestJS also work |
| Database | PostgreSQL 18 | It can block double bookings by itself |
| Web | React | Any UI library is fine |
| Pipeline | GitHub Actions + Docker | GitLab CI and others have the same ideas |

The tools can change. The steps do not.

### Words you will see

| Word | Simple meaning |
|---|---|
| Production (prod) | The real app that real users use |
| Staging | A copy of production for final tests |
| Deploy | Put a new version on a server |
| Release | Let users see the new version. This can be later than the deploy |
| Rollback | Go back to the last good version |
| Migration | A controlled change of the database, data, API, library or server |
| CI / CD | Robots that test every change / robots that deliver it |
| Regression | Something that worked before and is now broken |
| QA | Quality assurance: planning, testing, reporting bugs, and deciding if the app is good enough |
| Flaky test | A test that is sometimes green and sometimes red without a code change |
| Fixture, factory, seed | Ways to make test data |
