// Tayyor sahnalar. Yangisi: scenes/ ga komponent, components.js va shu yerga bittadan yozuv.
const t = (key, label, kind = 'text') => ({key, label, kind});
const rows = {key: 'rows', label: 'Qatorlar', kind: 'rows', cols: [['label', 'Nomi'], ['note', 'Izoh']]};
const eye = (label, defaults, fields) => ({label, dur: 240, x: 0, y: 0, width: (p) => p.width, defaults, fields, in: {type: 'none', dur: 0}});

export const SCENES = {
  bars: {label: 'Ustunli grafik', dur: 60, x: 80, y: 650,
    defaults: {title: "Oylar bo'yicha o'quvchilar", firstAt: 8, step: 5,
      rows: [{label: 'Iyul', value: 120}, {label: 'Avg', value: 135}, {label: 'Sen', value: 168}, {label: 'Okt', value: 186}, {label: 'Noy', value: 214}, {label: 'Dek', value: 248}]},
    fields: [{key: 'title', label: 'Sarlavha', kind: 'text'}, {key: 'rows', label: 'Oylar', kind: 'rows', cols: [['label', 'Oy'], ['value', "O'quvchi", 'number']]},
      {key: 'firstAt', label: 'Birinchi ustun vaqti', kind: 'time'}, {key: 'step', label: "Ustunlar oralig'i (kadr)", kind: 'number', min: 1, max: 20}]},
  eyeHero: eye("Ko'z: katta ko'z", {y: 650}, [t('y', 'Balandlik', 'number')]),
  eyeGuards: eye("Ko'z: qo'riqchilar", {firstAt: 20, step: 70, rows: [{label: 'Qosh', note: 'Terni chetga buradi'}, {label: 'Kiprik', note: "Changni to'sadi"}, {label: 'Qovoq', note: "Pirpirab, ko'zni namlaydi"}]},
    [rows, t('firstAt', 'Birinchisi', 'time'), t('step', "Oralig'i (kadr)", 'number')]),
  eyePupil: eye("Ko'z: qorachiq", {lightAt: 40, darkAt: 135, light:"Yorug'da qorachiq kichrayadi", night: "Qorong'ida qorachiq kattalashadi"},
    [t('light', "Yorug'da"), t('night', "Qorong'ida"), t('lightAt', "Yorug' tushishi", 'time'), t('darkAt', "Qorong'i tushishi", 'time')]),
  eyePath: eye("Ko'z: yorug'lik yo'li", {rayAt: 30, corneaAt: 30, pupilAt: 85, lensAt: 140, retinaAt: 195, flipAt: 220, cornea:'Shox parda', pupil: 'Qorachiq', lens: 'Gavhar', retina: "To'r parda", flip: 'Rasm teskari!'},
    [t('cornea', '1-qism'), t('pupil', '2-qism'), t('lens', '3-qism'), t('retina', '4-qism'), t('flip', 'Xulosa'), t('rayAt', 'Nur chiqishi', 'time'), t('corneaAt', '1-vaqti', 'time'), t('pupilAt', '2-vaqti', 'time'), t('lensAt', '3-vaqti', 'time'), t('retinaAt', '4-vaqti', 'time'), t('flipAt', 'Xulosa vaqti', 'time')]),
  eyeBrain: eye("Ko'z: miya", {sendAt: 40, flipAt: 130, nerve: "Ko'ruv nervi", brain: 'Miya', done: "Miya rasmni to'g'rilaydi!"},
    [t('nerve', 'Nerv'), t('brain', 'Miya'), t('done', 'Xulosa'), t('sendAt', 'Signal ketishi', 'time'), t('flipAt', "Rasm to'g'rilanishi", 'time')]),
  eyeCells: eye("Ko'z: tayoqcha va kolbacha", {rodAt: 8, coneAt: 110, rod: 'Tayoqchalar', rodNote: "Xira yorug'da ko'ramiz", cone: 'Kolbachalar', coneNote: "Ranglarni ko'ramiz"},
    [t('rod', '1-nomi'), t('rodNote', '1-izoh'), t('cone', '2-nomi'), t('coneNote', '2-izoh'), t('rodAt', '1-vaqti', 'time'), t('coneAt', '2-vaqti', 'time')]),
  eyeTry: eye("Ko'z: tajriba", {closeAt: 60, countAt: 68, openAt: 165,step1: 'Oyna oldiga turing', step2: "Ko'zni yumib, 10 gacha sanang", step3: 'Oching: qorachiq tez kichrayadi!'},
    [t('step1', '1-qadam'), t('step2', '2-qadam'), t('step3', '3-qadam'), t('closeAt', 'Yumilishi', 'time'), t('countAt', 'Sanoq boshlanishi', 'time'), t('openAt', 'Ochilishi', 'time')]),
  eyeCare: eye("Ko'z: asrash qoidalari", {firstAt: 12, step: 60, rows: [{label: 'Dam bering', note: 'Ekrandan uzoqqa qarang'}, {label: 'Quyosh', note: 'Unga tik qaramang'}, {label: "Toza qo'l", note: "Ko'zni ishqalamang"}, {label: 'Foydali taom', note: "Sabzi va ko'katlar"}]},
    [rows, t('firstAt', 'Birinchisi', 'time'), t('step', "Oralig'i (kadr)", 'number')]),
};
