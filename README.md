# Reading List

A React app with an Express API and a MongoDB database. Books store their tags and reference an author. The API populates that reference when returning a book.

## Run locally

Use Node.js 24 LTS, npm and Docker Compose. From the repository root, start MongoDB. The volume declared in `compose.yaml` stores the database between container restarts.

```sh
docker compose up -d
cd server
npm ci
cp .env.example .env
npm run seed
npm start
```

The seed command clears the books and authors collections in the configured database and loads sample data. Use it with a development database. In another terminal run:

```sh
cd client
npm ci
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Configure the API port, allowed origin and database URI in `server/.env`. If the API port changes, update `VITE_API_URL` in `client/.env` and restart Vite. Use `npm run dev` in the server directory for watch mode.

## Book list and pagination

`GET /api/books` accepts `genre`, `read`, `author`, `tag`, `q`, `sort`, `order`, `limit` and `page`. The response is an array and `X-Total-Count` reports the number of matches before paging. When sorting by rating, unrated books appear first in ascending order and last in descending order because MongoDB compares null below numbers.

## Reasoning

- **Persistence.** MongoDB stores the data under `/data/db`, which Compose maps to the named volume. A server restart leaves the database alone, and a normal Compose stop and start should keep the volume. Removing the volume with `docker compose down -v` discards those data files. Restarting the API during the native MongoDB test kept all eight books. The Docker Compose sequence was not run.
- **Uniqueness.** MongoDB enforces the compound index when a write reaches the database. A duplicate title and author produced a MongoServerError with code 11000 in a scratch script and HTTP 409 through the API. The error middleware maps database code `11000` to that response.
- **Update validators.** In a scratch script, the default update stored the future year 2027. Adding `runValidators: true` returned ValidationError. Using find, change and save lets the book schema check the merged document, including the relationship between `read` and `rating`.
- **Invalid and missing IDs.** A malformed ID cannot be cast to an ObjectId. The route rejects it with 400 before querying. A valid ID can be queried, but if Mongoose returns no document the API sends 404.
- **Embedding and references.** Tags are small strings that are read with their book, so storing them on the book keeps reads simple. Authors can be shared by multiple books and have their own resource. Tags would be candidates for references if they gained independent metadata and needed to be managed centrally.
- **Integrity and population.** The author route checks for books before deleting an author. Deleting a referenced author directly in the test database returned a book with `author: null` on the next API read. Mongoose debug output for a populated page showed `books.find` and `authors.find`, with one batched query for the authors. The pagination endpoint also runs a separate count.
- **Configuration.** The committed example file uses a local MongoDB URI without a password, and the server and seed script include the same local default. A different URI goes in the ignored `server/.env` file or in the hosting environment under `MONGODB_URI`.

## Self-study

- The compound index uses collation strength 2 to compare title casing. The test creates a book and tries the same title with different casing for the same author. [MongoDB case-insensitive indexes](https://www.mongodb.com/docs/manual/core/index-case-insensitive/)
- The route uses `isObjectIdOrHexString` to require a 24-character hex string from the URL. `isValidObjectId` answers whether Mongoose can cast the value and accepts additional input types. [Mongoose API](https://mongoosejs.com/docs/api/mongoose.html)
- The HTTP routes return Mongoose documents so the shared JSON transform can expose `id`. A lean query returns plain objects and skips document behavior, so a lean API response would need to shape those fields separately. [Mongoose lean guide](https://mongoosejs.com/docs/tutorials/lean.html)
- Statistics project only the fields they need and calculate the counts in JavaScript. An aggregation pipeline could move the grouping and averaging into MongoDB for larger collections.

## Testing evidence

The HTTP requests below were captured against a temporary native MongoDB 8 instance and the Express server. The shown ports and ObjectIds come from that run.

### Combined list filters

```text
$ curl --include --silent --show-error -X GET 'http://127.0.0.1:53216/api/books?genre=fiction&read=true&limit=2'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 1
Content-Type: application/json; charset=utf-8
Content-Length: 273
ETag: W/"111-kUzOdGppTDWrz8DqCEONdBysuRY"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"Frankenstein","author":{"name":"Mary Shelley","id":"6b0de5cc4c640bc27982b94a"},"year":1818,"genre":"fiction","read":true,"rating":4,"tags":["classic"],"createdAt":"2026-11-30T21:08:28.117Z","updatedAt":"2026-11-30T21:08:28.117Z","id":"6b0de5cc4c640bc27982b94e"}]
```

### Book with populated author

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/books/6b0de5cc4c640bc27982b94e
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 271
ETag: W/"10f-zeYPeJfofUuZ9pgyKkI2mMKdV+k"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Frankenstein","author":{"name":"Mary Shelley","id":"6b0de5cc4c640bc27982b94a"},"year":1818,"genre":"fiction","read":true,"rating":4,"tags":["classic"],"createdAt":"2026-11-30T21:08:28.117Z","updatedAt":"2026-11-30T21:08:28.117Z","id":"6b0de5cc4c640bc27982b94e"}
```

### Statistics before adding a book

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-2vCLMNaztEVebZGZhH4D935bNRE"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":2,"unread":6,"averageRating":4.5,"byGenre":{"fiction":4,"fantasy":2,"science":2}}
```

### Create a book

```text
$ curl --include --silent --show-error -X POST -H 'Content-Type: application/json' --data '{"title":"Mathilda","author":"6b0de5cc4c640bc27982b94a","year":1959,"genre":"fiction"}' http://127.0.0.1:53216/api/books
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b0de5ccfabf63d3b888964c
Content-Type: application/json; charset=utf-8
Content-Length: 262
ETag: W/"106-jSPO1lPAXbqWLvlDWzzCWfEUzSI"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Mathilda","author":{"name":"Mary Shelley","id":"6b0de5cc4c640bc27982b94a"},"year":1959,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-11-30T21:08:28.406Z","updatedAt":"2026-11-30T21:08:28.406Z","id":"6b0de5ccfabf63d3b888964c"}
```

### Statistics after adding a book

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-idcP8EOU518sp3n3Vlmt7X3bi5c"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":9,"read":2,"unread":7,"averageRating":4.5,"byGenre":{"fiction":5,"fantasy":2,"science":2}}
```

### Invalid book fields

```text
$ curl --include --silent --show-error -X POST -H 'Content-Type: application/json' --data '{"title":"","author":"6b0de5cc4c640bc27982b94a","year":999,"genre":"fiction"}' http://127.0.0.1:53216/api/books
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 132
ETag: W/"84-8xzHsujOhHyczFjF95aitIXlznQ"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["Path `title` is required.","Path `year` (999) is less than minimum allowed value (1000)."]}
```

### Rating an unread book

```text
$ curl --include --silent --show-error -X PATCH -H 'Content-Type: application/json' --data '{"rating":5}' http://127.0.0.1:53216/api/books/6b0de5ccfabf63d3b888964c
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 116
ETag: W/"74-Z3Dsj/XGSClKuhTT6Z9pO3RndNA"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["Rating must be an integer from 1 to 5 and is only allowed for read books"]}
```

### Malformed book ID

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/books/not-an-id
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 27
ETag: W/"1b-b8Y5Y6vo6qbQane07iHn5KJzZdY"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid book ID"}
```

### Valid but missing book ID

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/books/000000000000000000000000
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

### Missing author reference

```text
$ curl --include --silent --show-error -X POST -H 'Content-Type: application/json' --data '{"title":"Mathilda","author":"000000000000000000000000","year":1959,"genre":"fiction"}' http://127.0.0.1:53216/api/books
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-Nwge0pawUHtBhJ9AsZiDlEY5/04"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Choose an existing author"}
```

### Duplicate title and author

```text
$ curl --include --silent --show-error -X POST -H 'Content-Type: application/json' --data '{"title":"mATHILDA","author":"6b0de5cc4c640bc27982b94a","year":1959,"genre":"fiction"}' http://127.0.0.1:53216/api/books
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-2c1C1g391v7d946dH2ia19VmRmw"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A record with those values already exists"}
```

### Delete an author with books

```text
$ curl --include --silent --show-error -X DELETE http://127.0.0.1:53216/api/authors/6b0de5cc4c640bc27982b94a
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-D353Pe7P6Ls2vHxJ8x42via4/yc"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
```

### Delete a book

```text
$ curl --include --silent --show-error -X DELETE http://127.0.0.1:53216/api/books/6b0de5ccfabf63d3b888964c
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

### Repeat the same deletion

```text
$ curl --include --silent --show-error -X DELETE http://127.0.0.1:53216/api/books/6b0de5ccfabf63d3b888964c
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 30 Nov 2026 21:08:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

## MongoDB inspection

The book stores its author as an ObjectId. The author document holds the name. The compound title and author index is unique and uses a case-insensitive collation.

```text
$ mongosh "mongodb://127.0.0.1:53215/readinglist_test" --quiet --eval "db.books.findOne()"
{
  _id: ObjectId('6b0de5cc4c640bc27982b94e'),
  title: 'Frankenstein',
  author: ObjectId('6b0de5cc4c640bc27982b94a'),
  year: 1818,
  genre: 'fiction',
  read: true,
  rating: 4,
  tags: [ 'classic' ],
  __v: 0,
  createdAt: ISODate('2026-11-30T21:08:28.117Z'),
  updatedAt: ISODate('2026-11-30T21:08:28.117Z')
}

$ mongosh "mongodb://127.0.0.1:53215/readinglist_test" --quiet --eval "db.authors.findOne()"
{
  _id: ObjectId('6b0de5cc4c640bc27982b94a'),
  name: 'Mary Shelley',
  born: 1797,
  __v: 0,
  createdAt: ISODate('2026-11-30T21:08:28.114Z'),
  updatedAt: ISODate('2026-11-30T21:08:28.114Z')
}

$ mongosh "mongodb://127.0.0.1:53215/readinglist_test" --quiet --eval "db.books.getIndexes()"
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  }
]

```

### Statistics after an API restart

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 99
ETag: W/"63-2vCLMNaztEVebZGZhH4D935bNRE"
Date: Mon, 30 Nov 2026 21:08:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":2,"unread":6,"averageRating":4.5,"byGenre":{"fiction":4,"fantasy":2,"science":2}}
```

### Book after direct deletion of its author

```text
$ curl --include --silent --show-error -X GET http://127.0.0.1:53216/api/books/6b0de5cc4c640bc27982b94e
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 220
ETag: W/"dc-zZsG656yBPaJ9CWyQ6pQ/KdLHJA"
Date: Mon, 30 Nov 2026 21:08:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Frankenstein","author":null,"year":1818,"genre":"fiction","read":true,"rating":4,"tags":["classic"],"createdAt":"2026-11-30T21:08:28.117Z","updatedAt":"2026-11-30T21:08:29.066Z","id":"6b0de5cc4c640bc27982b94e"}
```
