# MARK

A personal achievement journal for noticing how far you've come. Every win counts. Mark it.

MARK syncs your achievements across devices through Supabase. Sign up or log in with an email and password; your session is remembered on the device. Entries and their private photos belong to your account.

The interface defaults to light mode. Use the round sun/moon control in the navigation to switch themes; your choice is saved on that device. You can optionally add a profile photo, stored privately in the `photos` bucket.

## Journal experience

The timeline is grouped into rounded, full-width date rows. Each row has a date header and a single horizontally scrollable line of cards, sorted earliest-to-latest. Cards show the time and edit/delete controls above a photo, then the title and note; tap a card for its full details or tap its photo to enlarge it. Swipe a row to see more cards.

The heatmap shows the current month and the previous 6 months in a GitHub-style grid, with 7 weekday rows and fixed-width weekly columns. Past and today's days use the contribution colors; upcoming days in the current month have dashed squares. Hover or tap an upcoming square to see its date; click a past or today's square to jump to and briefly highlight the matching timeline row. The **Less to More** legend also identifies upcoming days. The countdown chip shows the days until next month and a ring for this month’s progress; the calendar advances to the new month automatically.

On mobile, use the slide-down navigation and floating **+** button. The heatmap scrolls horizontally through its seven months and opens with the latest weeks in view; date rows show a peek of the next card, and forms and win details open as bottom sheets. The sun/moon theme toggle switches between light and dark colors. Sections and date rows fade up as they enter view, with subtle card hover effects. Saving a win adds a brief confetti burst. Animations respect your device’s reduced-motion preference.

## Supabase setup

1. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's API settings.
2. In the Supabase SQL editor, create the entries table and row-level security policies:

   ```sql
   create table public.entries (
     id uuid primary key,
     user_id uuid not null references auth.users(id) on delete cascade,
     date date not null,
     message text not null,
     note text,
     photo_path text,
     created_at timestamptz not null
   );

   alter table public.entries enable row level security;

   create policy "Users can read their own entries"
     on public.entries for select to authenticated
     using (auth.uid() = user_id);

   create policy "Users can create their own entries"
     on public.entries for insert to authenticated
     with check (auth.uid() = user_id);

   create policy "Users can update their own entries"
     on public.entries for update to authenticated
     using (auth.uid() = user_id)
     with check (auth.uid() = user_id);

   create policy "Users can delete their own entries"
     on public.entries for delete to authenticated
     using (auth.uid() = user_id);
   ```

3. In the Supabase SQL editor, create the **private** Storage bucket named `photos`:

   ```sql
   insert into storage.buckets (id, name, public)
   values ('photos', 'photos', false)
   on conflict (id) do update set public = false;
   ```

   Then add this policy on `storage.objects` so users can only manage their own folder:

   ```sql
   create policy "Users can manage their own photos"
     on storage.objects for all to authenticated
     using (
       bucket_id = 'photos'
       and (storage.foldername(name))[1] = auth.uid()::text
     )
     with check (
       bucket_id = 'photos'
       and (storage.foldername(name))[1] = auth.uid()::text
     );
   ```

4. Start the app and create an account. If email confirmation is enabled, confirm the message Supabase sends before logging in.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. To create a production build:

```sh
npm run build
```

## Data and backups

The app loads and saves entries in Supabase when online. Photos are compressed to JPEG (maximum 900px), stored privately, and displayed with short-lived signed URLs. Log in with the same account on another device to access your journal.

If you used an earlier local-only version, log in on the device that has that journal and choose **Import my old local data** once. JSON **Export** downloads your entries without photos. **Import** adds backup entries and updates matching IDs.
