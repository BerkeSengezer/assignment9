# Reading List

A React app with an Express API and MongoDB. Each reader has a private book list and their own statistics. Signed-in readers can add authors, and administrators can edit or remove them.

## Run locally

Use Node.js 24 LTS, npm and Docker Compose. From the repository root:

```sh
docker compose up -d
cd server
npm ci
cp .env.example .env
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

Put the generated secret in `server/.env` as `JWT_SECRET`. Set `SEED_PASSWORD` before running `npm run seed`. That command replaces users, authors and books in the configured database, so use it with a development database. It creates `reader1@example.com`, `reader2@example.com` and `admin@example.com`, all using the seed password.

```sh
npm run seed
npm start
```

To add or update an administrator separately, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` and run `npm run seed-admin` from the server directory. The demo seed replaces these accounts too if you run it again.

In another terminal:

```sh
cd client
npm ci
cp .env.example .env
npm run dev
```

The client runs at `http://localhost:5173`, the API at port 3000 and MongoDB at port 27017 by default. The server reads `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI`, `JWT_SECRET` and `JWT_EXPIRES_IN` from its environment. Keep `CLIENT_ORIGIN` in sync with Vite and `VITE_API_URL` in sync with the API port. JWTs last one hour by default.

Books from the earlier assignment have no assigned owner and are hidden until assigned to a user. The server synchronizes the book index so the old global title-and-author constraint gives way to the owner-scoped constraint.

## Files and middleware

- `server/index.js` starts the API, mounts the routes and handles book requests and errors. `authRoutes.js` handles registration and login. `authorRoutes.js` registers the shared author routes.
- `server/models` holds the Mongoose schemas and JSON transform. `middleware.js` contains logging, ID validation and access checks.
- `client/src/api` is the network layer. `AuthContext.jsx` holds the session, and `ProtectedRoute.jsx` controls access to the app.

1. The logger goes first so it can record status and duration even for rejected requests.
2. CORS handles browser preflight before authentication. The JSON parser makes request bodies available to the handlers.
3. Public login and registration routes are registered before prefix guards. The guards load the signed-in user for all protected resources.
4. Route middleware checks the admin role where required, then validates the ID before querying MongoDB.
5. The API fallback handles unmatched requests. The final error middleware handles parsing, validation, duplicate keys and unexpected failures.

## Reasoning

1. **Order.** I moved CORS after authentication in a temporary copy. A protected `OPTIONS /api/books` request received 401 with no CORS headers because preflight carries the header name it wants to use, rather than an actual bearer token. The browser UI reported “Failed to fetch” in this copy, where the public login response also lacked CORS headers. The console message was unavailable in this run.
2. **Hashing.** On this Mac one bcrypt hash took 48 ms at cost 10 and 762 ms at cost 14. That is about 16 times more work per guess, and the server also pays more for each real password check. A plain SHA-256 hash is designed to be fast and gives much less resistance to offline password guessing.
3. **Tampering.** I changed a local test token’s role from `user` to `admin` and kept the original signature. The API returned 401 because HS256 verification covers the payload, and the original signature no longer matched. In the same test, `jwt.decode` returned the changed role because it reads claims without checking the signature.
4. **Status codes.** A request to `/api/me` without a token gets 401 because identity is missing. A logged-in reader deleting an author gets 403 because the action requires a privileged role. A book from another account gets the same 404 as a missing book so readers cannot tell those cases apart.
5. **Login messages.** Wrong passwords and unknown addresses returned the same 401 body and Bearer challenge. Five curl timings for each had the same median of 191 ms, with observations ranging from 190 to 192 ms in both cases. The database hit versus miss can still affect timings, and a local sample this small cannot rule out a measurable difference.
6. **Logout.** After logging out in the browser, replaying the earlier test token still returned 200 from `/api/me`. Logout clears the client session, while the server validates an independently signed token until its expiry. Immediate revocation would need server-side state, such as a denylist checked during authentication.
7. **Token storage.** The token and user are saved in local storage so a reload restores the session. Script execution through XSS could expose the token. An HttpOnly cookie limits direct JavaScript access, and because the browser attaches cookies automatically, the app would need to address CSRF.

## Self-study

- bcrypt only uses the first 72 bytes. Unicode characters can occupy several UTF-8 bytes, so registration checks `Buffer.byteLength(password)` separately from the minimum length. Login compares against a dummy hash at the same cost when the account does not exist. [bcrypt documentation](https://github.com/kelektiv/node.bcrypt.js)
- `randomBytes(32)` produces 32 random bytes. Hex encoding gives an environment-friendly secret with 64 characters. [Node.js crypto documentation](https://nodejs.org/api/crypto.html#cryptorandombytessize-callback)
- Verification allows only HS256. Invalid signatures and malformed tokens produce `JsonWebTokenError`, and expiry produces `TokenExpiredError`. The short-lived token in the test came from a second server with `JWT_EXPIRES_IN=1s`. [jsonwebtoken documentation](https://github.com/auth0/node-jsonwebtoken)
- `WWW-Authenticate: Bearer` tells a client which authentication scheme it can use after a 401. [RFC 6750](https://www.rfc-editor.org/rfc/rfc6750#section-3)
- A refresh token is a separate credential used to obtain a new access token. This app has a single access token and requires sign-in after expiry. [RFC 6749](https://www.rfc-editor.org/rfc/rfc6749#section-1.5)

## Challenges

- The earlier title-and-author index was global. After adding owners, the database had to replace that index before different readers could save the same book.
- The client needed the saved token before making its first request after reload. It now checks the account first and offers a retry if that check fails temporarily.
- Author editing sends a null birth year when the field is cleared. The schema needed to accept null while still validating any year provided.

## Test evidence

The application was tested against a separate local MongoDB 8 instance. The browser returned to the requested books URL after login, kept the reader signed in after a reload, and returned to login after logout. During browser login, the server recorded `OPTIONS /api/books?order=asc&limit=10&page=1` returning 204 before the books GET returned 200. The preflight asked to use the `authorization` header on a GET from `http://localhost:5173`. Repeating that preflight with curl confirmed `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Headers: authorization`, and `Access-Control-Allow-Methods` including GET. Those headers let the browser send the subsequent GET with its Bearer token.

### MongoDB shell

The shell was run against the local test instance. The password hash is redacted. A user document stores `passwordHash` and no plaintext password. A book stores `owner` and `author` as ObjectId references.

```js
{
  _id: ObjectId('6b168df84d8ae3d5289b368b'),
  email: 'admin@example.com',
  passwordHash: '$2b$12$[redacted]',
  role: 'admin',
  createdAt: ISODate('2026-12-07T10:44:08.981Z'),
  updatedAt: ISODate('2026-12-07T10:44:08.981Z'),
  __v: 0
}
{
  _id: ObjectId('6b168df84d8ae3d5289b3690'),
  owner: ObjectId('6b168df84d8ae3d5289b3689'),
  title: 'Frankenstein',
  author: ObjectId('6b168df84d8ae3d5289b368c'),
  year: 1818,
  genre: 'fiction',
  read: true,
  rating: 4,
  tags: [
    'classic'
  ],
  __v: 0,
  createdAt: ISODate('2026-12-07T10:44:08.984Z'),
  updatedAt: ISODate('2026-12-07T10:44:08.984Z')
}

```

### HTTP responses

Login response bodies have their bearer tokens redacted.

#### Registration

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 151
ETag: W/"97-v9Rm8dIka3rkskHTpiQJ72e3sUg"
Date: Mon, 07 Dec 2026 10:44:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"new@example.com","role":"user","createdAt":"2026-12-07T10:44:43.425Z","updatedAt":"2026-12-07T10:44:43.425Z","id":"6b168e1bf1b8a1d98ee5213d"}
```

#### Registration with an admin role in the body

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 156
ETag: W/"9c-TU9yW0XcaGbuvklTzukqVEtp8vY"
Date: Mon, 07 Dec 2026 10:44:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"new-role@example.com","role":"user","createdAt":"2026-12-07T10:44:43.624Z","updatedAt":"2026-12-07T10:44:43.624Z","id":"6b168e1bf1b8a1d98ee5213e"}
```

#### Duplicate email

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-Nu42EHCma67NuR3q8UmQ1ieWUJ4"
Date: Mon, 07 Dec 2026 10:44:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Email is already registered"}
```

#### Invalid registration

```http
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 39
ETag: W/"27-7wBqbEJA8Gs1lohhZDpHVb4Lplw"
Date: Mon, 07 Dec 2026 10:44:43 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Enter a valid email address"}
```

#### Login

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 366
ETag: W/"16e-fPKrKjbL1hOVkzrJ0RbKT/T6X4U"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"[redacted]","user":{"email":"reader1@example.com","role":"user","createdAt":"2026-12-07T10:44:08.980Z","updatedAt":"2026-12-07T10:44:08.980Z","id":"6b168df84d8ae3d5289b3689"}}
```

#### Second reader login

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 366
ETag: W/"16e-rb6oMJLdH1JV9a+CBCif1ZTM7Pw"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"[redacted]","user":{"email":"reader2@example.com","role":"user","createdAt":"2026-12-07T10:44:08.981Z","updatedAt":"2026-12-07T10:44:08.981Z","id":"6b168df84d8ae3d5289b368a"}}
```

#### Administrator login

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 366
ETag: W/"16e-9+4Febty4R6Ygx1chpfR2qwS/h4"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"[redacted]","user":{"email":"admin@example.com","role":"admin","createdAt":"2026-12-07T10:44:08.981Z","updatedAt":"2026-12-07T10:44:08.981Z","id":"6b168df84d8ae3d5289b368b"}}
```

#### Wrong password

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

#### Unknown email

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

#### Current user

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 155
ETag: W/"9b-QKxxYeYNbttDmclVRyWIYM8jevE"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"reader1@example.com","role":"user","createdAt":"2026-12-07T10:44:08.980Z","updatedAt":"2026-12-07T10:44:08.980Z","id":"6b168df84d8ae3d5289b3689"}
```

#### Missing token

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

#### Modified signature

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

#### First reader books

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
X-Total-Count: 3
Content-Type: application/json; charset=utf-8
Content-Length: 923
ETag: W/"39b-eahVQOYbbuC3JCcCXVPrl0VhsQk"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"owner":"6b168df84d8ae3d5289b3689","title":"Frankenstein","author":{"name":"Mary Shelley","id":"6b168df84d8ae3d5289b368c"},"year":1818,"genre":"fiction","read":true,"rating":4,"tags":["classic"],"createdAt":"2026-12-07T10:44:08.984Z","updatedAt":"2026-12-07T10:44:08.984Z","id":"6b168df84d8ae3d5289b3690"},{"owner":"6b168df84d8ae3d5289b3689","title":"The Last Man","author":{"name":"Mary Shelley","id":"6b168df84d8ae3d5289b368c"},"year":1826,"genre":"fiction","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T10:44:08.985Z","updatedAt":"2026-12-07T10:44:08.985Z","id":"6b168df84d8ae3d5289b3691"},{"owner":"6b168df84d8ae3d5289b3689","title":"The Hobbit","author":{"name":"J.R.R. Tolkien","id":"6b168df84d8ae3d5289b368d"},"year":1937,"genre":"fantasy","read":false,"rating":null,"tags":["adventure"],"createdAt":"2026-12-07T10:44:08.985Z","updatedAt":"2026-12-07T10:44:08.985Z","id":"6b168df84d8ae3d5289b3692"}]
```

#### Another reader’s book

```http
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 26
ETag: W/"1a-9K7Ys+5Z9m3qczPTmMk82VGBL7g"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book not found"}
```

#### Shared authors

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 590
ETag: W/"24e-FEv3L3X4BtDNlcgRwx5s3jf7t8A"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"name":"Carl Sagan","born":1934,"createdAt":"2026-12-07T10:44:08.982Z","updatedAt":"2026-12-07T10:44:08.982Z","id":"6b168df84d8ae3d5289b368e"},{"name":"J.R.R. Tolkien","born":1892,"createdAt":"2026-12-07T10:44:08.982Z","updatedAt":"2026-12-07T10:44:08.982Z","id":"6b168df84d8ae3d5289b368d"},{"name":"Mary Shelley","born":1797,"createdAt":"2026-12-07T10:44:08.982Z","updatedAt":"2026-12-07T10:44:08.982Z","id":"6b168df84d8ae3d5289b368c"},{"name":"Octavia E. Butler","born":1947,"createdAt":"2026-12-07T10:44:08.982Z","updatedAt":"2026-12-07T10:44:08.982Z","id":"6b168df84d8ae3d5289b368f"}]
```

#### Server sets the book owner

```http
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Location: /api/books/6b168e1cf1b8a1d98ee52140
Content-Type: application/json; charset=utf-8
Content-Length: 304
ETag: W/"130-djGJDBk/ee8yjkjvpye0EPo+T9M"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"owner":"6b168df84d8ae3d5289b3689","title":"Authorization check","author":{"name":"Carl Sagan","id":"6b168df84d8ae3d5289b368e"},"year":2025,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T10:44:44.868Z","updatedAt":"2026-12-07T10:44:44.868Z","id":"6b168e1cf1b8a1d98ee52140"}
```

#### Normal user cannot delete an author

```http
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-TLNzmZqKxaTuFdX/dVWWPBu44/c"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Forbidden"}
```

#### Admin cannot delete an author linked to books

```http
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-D353Pe7P6Ls2vHxJ8x42via4/yc"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete an author who still has books"}
```

#### First reader statistics

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 95
ETag: W/"5f-QKPbVzYt85pojMG2zTBDQF3k5ak"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":1,"unread":3,"averageRating":4,"byGenre":{"other":1,"fiction":2,"fantasy":1}}
```

#### Second reader statistics

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-bcP3ZamsgUe5aGea0GC7V4A968M"
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":5,"read":1,"unread":4,"averageRating":5,"byGenre":{"science":2,"fiction":2,"fantasy":1}}
```

#### Authenticated browser preflight equivalent

```http
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count
Content-Length: 0
Date: Mon, 07 Dec 2026 10:44:44 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

#### Expired token from a server with JWT_EXPIRES_IN=1s

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 10:45:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

#### Original token after client logout

```http
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
Content-Type: application/json; charset=utf-8
Content-Length: 155
ETag: W/"9b-QKxxYeYNbttDmclVRyWIYM8jevE"
Date: Mon, 07 Dec 2026 10:45:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"reader1@example.com","role":"user","createdAt":"2026-12-07T10:44:08.980Z","updatedAt":"2026-12-07T10:44:08.980Z","id":"6b168df84d8ae3d5289b3689"}
```

#### Modified role with the original signature

```http
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count
WWW-Authenticate: Bearer
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 20:23:48 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```
