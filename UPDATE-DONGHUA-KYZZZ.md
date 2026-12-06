# Integrasi Donghua Anichin

Sumber donghua menggunakan API Anichin saja. Atur `APIKEY_KYZZZ` dan, bila diperlukan, `ANICHIN_API_URL` di environment server.

Endpoint yang digunakan:
- `list?type=home&page=1` untuk beranda
- `search?query=...` untuk pencarian
- `detail?slug=...` untuk detail dan daftar episode
- `episode?slug=...&episode=1` untuk sumber pemutaran
- `schedule?day=sunday` untuk jadwal

API key tidak boleh ditaruh di kode frontend atau dikirim ke browser. Pemutaran tetap melalui pemutar internal aplikasi; respons episode perlu menyediakan URL video atau embed yang dapat diputar.
