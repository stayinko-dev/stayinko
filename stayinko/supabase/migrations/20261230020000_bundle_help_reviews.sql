-- Bundle help + booking reviews: additive only.
-- One review per booking (prevents duplicate review rows from double submit).
create unique index if not exists reviews_booking_unique_idx
  on public.reviews(booking_id) where booking_id is not null;

-- Fast lookup of help requests bundled with a booking.
create index if not exists help_requests_booking_idx
  on public.help_requests(booking_id) where booking_id is not null;
