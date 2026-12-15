-- =====================================================================
--  OSBABASE — Migration 0006
--
--  Teks laporan tambahan agar PDF mengikuti template docx:
--    - empat tanda tangan (Ketua, Wakil Ketua, Sekretaris I, Sekretaris II)
--    - dua blok catatan di akhir laporan
--
--  Catatan: laporan_ttd_2 lama berisi "Sekretaris OSBA". Pada template
--  posisi itu adalah Wakil Ketua OSBA — diperbarui di bawah HANYA jika
--  nilainya masih default lama (tidak menimpa yang sudah Anda ubah).
--
--  Jalankan di Supabase SQL Editor > New query > tempel > Run.
-- =====================================================================

insert into public.app_texts (key, value) values
  ('laporan_ttd_3',            'Sekretaris I'),
  ('laporan_ttd_4',            'Sekretaris II'),
  ('laporan_catatan_osba',     ''),
  ('laporan_catatan_pembina',  '')
on conflict (key) do nothing;

update public.app_texts
   set value = 'Wakil Ketua OSBA', updated_at = now()
 where key = 'laporan_ttd_2'
   and value = 'Sekretaris OSBA';
