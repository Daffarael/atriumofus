import type { ExhibitionBundle } from '../types/museum';

export const DEFAULT_EXHIBITION: ExhibitionBundle = {
  settings: {
    id: 'default-settings',
    exhibition_title: 'The Atrium of Us',
    exhibition_subtitle: 'Ruang Waktu Kecil untuk Segala Cerita Tentang Kita',
    foyer_intro:
      'Selamat datang di ruang kecil tempat langkah, tawa, dan senja yang pernah kita lewati bersama tersimpan tenang.',
    sender_name: 'Dapa',
    recipient_name: 'Najemy',
    finale_letter_title: 'Untuk Kita, Hari Ini dan Nanti',
    finale_letter_body:
      'Hai Najemy,\n\nTerima kasih sudah menjadi rumah paling tenang di setiap hari yang ramai, dan menjadi teman paling hangat di setiap perjalanan.\n\nRuang ini mungkin baru berisi beberapa kepingan awal, karena sebagian besar cerita terbaik kita masih menunggu untuk dijalani bersama.\n\nSemoga kita selalu punya waktu untuk berhenti sebentar, melihat ke belakang dengan senyum, lalu melangkah lagi bersama ke depan.',
    audio_url: '/audio/romansa-ke-masa-depan.mp3',
    audio_title: 'Glenn Fredly — "Romansa Ke Masa Depan"',
    visitor_passcode: null,
    dapa_access_code: 'DAPA01',
    najemy_access_code: 'NAJEMY02',
    updated_at: new Date().toISOString(),
  },
  chapters: [
    {
      id: 'ch-1',
      title: 'Bab I — Awal Cerita',
      subtitle: 'Ketika percakapan sederhana mulai terasa berarti',
      sort_order: 1,
    },
    {
      id: 'ch-2',
      title: 'Bab II — Perjalanan & Senja',
      subtitle: 'Jejak langkah, jalan jauh, dan langit sore yang kita saksikan bersama',
      sort_order: 2,
    },
    {
      id: 'ch-3',
      title: 'Bab III — Hal-Hal Kecil Tentang Kita',
      subtitle: 'Detail sederhana sehari-hari yang selalu ingin diulang',
      sort_order: 3,
    },
  ],
  memories: [
    {
      id: 'mem-1',
      chapter_id: 'ch-1',
      title: 'Dua Cangkir di Sudut Jendela',
      memory_date: 'Mei 2026',
      location: 'Kopi Sore Favorit',
      description:
        'Pertama kali duduk cukup lama sampai matahari turun menyentuh meja kayu. Di sinilah obrolan ringan berubah menjadi cerita yang tidak ingin cepat selesai.',
      image_url: '/placeholders/memory-01-coffee.jpg',
      aspect_ratio: 1.3333,
      sort_order: 1,
      is_featured: false,
    },
    {
      id: 'mem-2',
      chapter_id: 'ch-1',
      title: 'Langkah Berdampingan Menjelang Petang',
      memory_date: 'Juni 2026',
      location: 'Tepi Pantai Barat',
      description:
        'Tidak perlu tujuan yang jauh; berjalan pelan menyusuri garis air saat langit berubah jingga sudah cukup membuat waktu terasa berjalan lebih ramah.',
      image_url: '/placeholders/memory-02-shoreline.jpg',
      aspect_ratio: 0.75,
      sort_order: 2,
      is_featured: false,
    },
    {
      id: 'mem-3',
      chapter_id: 'ch-2',
      title: 'Danau Tenang di Balik Perjalanan',
      memory_date: 'Agustus 2026',
      location: 'Danau Singkarak, Sumatera Barat',
      description:
        'Berhenti sejenak di pinggir danau melihat pantulan awan dan bukit yang tenang. Hari itu jadi salah satu perjalanan paling damai yang selalu diingat.',
      image_url: '/placeholders/memory-03-lake-horizon.jpg',
      aspect_ratio: 1.7778,
      sort_order: 3,
      is_featured: false,
    },
    {
      id: 'mem-4',
      chapter_id: 'ch-2',
      title: 'Kabut Pagi & Cahaya Keemasan',
      memory_date: 'September 2026',
      location: 'Perbukitan Tinggi',
      description:
        'Udara dingin pagi hari langsung hangat saat sinar matahari mulai menembus kabut tipis di antara pepohonan.',
      image_url: '/placeholders/memory-04-tea-hills.jpg',
      aspect_ratio: 1.5059,
      sort_order: 4,
      is_featured: false,
    },
    {
      id: 'mem-5',
      chapter_id: 'ch-3',
      title: 'Bunga Putih di Ruang Kaca',
      memory_date: 'Oktober 2026',
      location: 'Taman Konservatori',
      description:
        'Hal-hal kecil yang dipilih dengan tulus selalu punya cara tersendiri untuk membuat hari biasa terasa istimewa.',
      image_url: '/placeholders/memory-05-bouquet.jpg',
      aspect_ratio: 0.75,
      sort_order: 5,
      is_featured: false,
    },
    {
      id: 'mem-6',
      chapter_id: 'ch-3',
      title: 'Senja Penutup Hari',
      memory_date: 'Desember 2026',
      location: 'Ujung Horizon',
      description:
        'Setiap sore yang turun bukan akhir dari cerita, melainkan pengingat betapa indahnya hari yang sudah dilalui bersama sebelum esok dimulai lagi.',
      image_url: '/placeholders/memory-06-golden-horizon.jpg',
      aspect_ratio: 1.5,
      sort_order: 6,
      is_featured: true,
    },
  ],
  guestbook: [
    {
      id: 'gb-1',
      author_name: 'Kurator Pameran',
      message:
        'Selamat menjelajah, Najemy. Di ruangan terakhir ini kamu bisa meninggalkan catatan kecil atau pesan balik tentang momen mana yang paling kamu suka.',
      created_at: new Date().toISOString(),
    },
  ],
};
