/* TEST ONLY. Runs typicode's own `jsonplaceholder` package locally so E2E tests are repeatable.
   The application itself never uses this: it calls https://jsonplaceholder.typicode.com. */
const app = require('jsonplaceholder/src/app');
app.listen(3999, () => process.stdout.write('mock on 3999\n'));
