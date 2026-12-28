/* Words in a note that give away its category. Used by Dompet and by the New window on Home. */
const NOTE_RULES = [
  [/\b(grab(?!food)|gojek|gocar|goride|maxim|krl|mrt|lrt|transjakarta|tije|busway|bensin|pertalite|pertamax|tol|parkir|taxi|taksi|ojek|kereta|bus)\b/i, 'Transport'],
  [/\b(gofood|grabfood|shopeefood|go-?food|delivery|pesan antar)\b/i, 'Food Delivery'],
  [/\b(kopi|coffee|starbucks|kenangan|janji jiwa|fore|teh|tea|boba|chatime|jus|juice|minum|es teh|matcha|latte)\b/i, 'Drink'],
  [/\b(snack|jajan|chiki|cemilan|camilan|keripik|roti|donut|biskuit|coklat|cokelat|martabak|gorengan)\b/i, 'Snack'],
  [/\b(resto|restoran|cafe|kafe|mall|dinner|brunch|sushi|ramen|bakso|mcd|kfc|pizza|hokben|eat out)\b/i, 'Eating Out'],
  [/\b(makan|lunch|sarapan|nasi|warung|warteg|padang|ayam|soto|mie|food)\b/i, 'Food'],
  [/\b(indomaret|alfamart|alfamidi|superindo|hypermart|lotte|transmart|ranch|sayur|buah|groceries|belanja bulanan|pasar)\b/i, 'Groceries'],
  [/\b(netflix|spotify|youtube|icloud|google one|disney|vidio|chatgpt|claude|subscription|langganan|premium)\b/i, 'Subscription'],
  [/\b(pulsa|internet|wifi|indihome|biznet|first ?media|kuota|paket data|telkomsel|xl|indosat)\b/i, 'Internet'],
  [/\b(laundry|cuci|setrika|dry clean)\b/i, 'Laundry'],
  [/\b(kos|kost|sewa|rent|kontrakan|apartemen)\b/i, 'Rent'],
  [/\b(dokter|obat|apotek|apotik|klinik|rumah sakit|rs|vitamin|bpjs|gigi|halodoc)\b/i, 'Healthcare'],
  [/\b(paylater|kredivo|akulaku|spaylater|gopaylater|cicilan|tagihan kartu)\b/i, 'Paylater'],
  [/\b(bioskop|cinema|xxi|cgv|game|steam|konser|concert|karaoke|nonton)\b/i, 'Entertainment'],
  [/\b(baju|uniqlo|zara|h&m|skincare|salon|potong rambut|barber|sepatu|kosmetik|makeup|parfum)\b/i, 'Beauty and Fashion'],
  [/\b(hp|handphone|laptop|gadget|charger|earphone|headphone|case|iphone|ipad|kabel)\b/i, 'Gadget'],
  [/\b(buku|kursus|course|udemy|kelas|sekolah|kuliah|ujian|toefl|ielts)\b/i, 'Education'],
  [/\b(tiket|hotel|pesawat|traveloka|tiket\.com|airbnb|liburan|trip|travel|villa)\b/i, 'Travel'],
  [/\b(kantor|office|meeting|client|work)\b/i, 'Work'],
  [/\b(listrik|pln|token|air|pdam|gas|galon|perabot|ikea|rumah)\b/i, 'Home'],
  [/\b(mama|papa|ibu|ayah|adik|kakak|keluarga|arisan|kado|hadiah)\b/i, 'Family & Personal']
];
