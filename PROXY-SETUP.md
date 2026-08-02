# Angular development proxy

The Angular frontend sends API requests to relative paths such as:

```text
/api/v1/auth/register
```

During local development, Angular Dev Server receives that request on port 4200 and forwards it to:

```text
http://localhost:5085/api/v1/auth/register
```

The browser Network tab will still display `http://localhost:4200/api/...`. This is expected because the proxy forwarding happens inside Angular Dev Server.

## Start the backend

Run the API and confirm the console shows:

```text
Now listening on: http://localhost:5085
```

## Start the frontend

From the Angular project folder:

```bash
npm install
npm start
```

`angular.json` now loads `proxy.conf.json` automatically, so both `npm start` and `ng serve` use the proxy.

After changing the proxy configuration, stop and restart Angular Dev Server.
