# Starlight Stays & Resorts — Frontend

Polished React + Vite client for the Starlight Stays microservices project.

## Run it

1. Start Discovery, User, Room, Booking, and Gateway services. The Gateway must be on `http://localhost:8080`.
2. In this folder, run `npm install`.
3. Run `npm run dev` and open the URL shown by Vite.

For local development, the Vite dev server proxies `/api/*` requests to the Gateway, so the browser avoids CORS issues. No `.env` file is needed locally. Set `VITE_API_BASE_URL` only for a deployed frontend when that Gateway explicitly allows cross-origin requests.

## Expected API contract

- `POST /api/users/register`
- `POST /api/users/login` → JWT response
- `GET /api/rooms/available`
- `GET /api/bookings`, `GET /api/bookings/{id}`
- `POST /api/bookings` with `roomId`, `checkInDate`, `checkOutDate`, `guests`, `totalPrice`
- `PUT /api/bookings/{id}/cancel`

The login response parser accepts common JWT property names (`token`, `jwt`, `accessToken`) so it works with typical Spring Boot DTOs.
