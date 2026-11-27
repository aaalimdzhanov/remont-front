// Тексты «Пользовательского соглашения» и «Политики конфиденциальности»
// (pages/terms.vue, pages/privacy.vue). Реквизиты не вписаны в текст —
// подставляются из настроек сайта (composables/useSiteInfo.ts):
//   {operator} — владелец сервиса, {details} — его реквизиты,
//   {email} — почта поддержки, {site} — адрес сайта.
//
// ВАЖНО: это рабочий черновик, написанный по тому, как сайт устроен на
// самом деле (что хранится, кому что видно). Перед запуском его должен
// проверить юрист, а узбекскую версию — носитель языка.
import type { InfoDoc } from './types'

// Дата текущей редакции обоих документов — меняется вместе с текстом.
export const LEGAL_UPDATED = '2026-11-24'

export const TERMS: Record<'ru' | 'uz', InfoDoc> = {
  ru: {
    title: 'Пользовательское соглашение',
    intro: 'Это соглашение между вами и {operator} — владельцем сервиса ishonchliusta ({site}). Регистрируясь или пользуясь сервисом, вы принимаете его условия.',
    sections: [
      {
        heading: '1. Что делает сервис',
        paragraphs: [
          'ishonchliusta помогает спланировать ремонт и найти мастера: рассчитать примерную стоимость, нарисовать план помещения, разместить заявку на работы, получить отклики мастеров и связаться с выбранным мастером.',
          'Сервис — площадка для встречи клиента и мастера. Он не выполняет ремонтные работы, не является стороной договора между клиентом и мастером и не отвечает за качество, сроки и стоимость работ.',
          'Цены калькулятора и сметы по плану — ориентировочные и не являются предложением выполнить работы за эту цену.',
        ],
      },
      {
        heading: '2. Аккаунт',
        items: [
          'Регистрация — по номеру телефона, подтверждённому кодом из SMS, и паролю.',
          'Вы отвечаете за сохранность пароля и за действия, совершённые из вашего аккаунта.',
          'Указывайте достоверные данные. Один человек — один аккаунт; в нём можно работать и как клиент, и как мастер.',
        ],
      },
      {
        heading: '3. Клиентам',
        items: [
          'Описывайте работу честно: вид работ, объём, город, сроки, чей материал. От этого зависит цена, которую назовут мастера.',
          'Публикуйте только свои фото помещения, без документов и других персональных данных.',
          'Выбор мастера — ваше решение. Перед началом работ договоритесь с мастером о цене, сроках и порядке оплаты.',
          'Когда работа выполнена, подтвердите это кнопкой «Принять работу».',
        ],
      },
      {
        heading: '4. Мастерам',
        items: [
          'Профиль, услуги, цены и фото работ должны быть достоверными. Фото в портфолио — только ваших работ.',
          'Отклик на заявку — ваше предложение цены клиенту. Если клиент вас выбрал, соблюдайте договорённости.',
          'Вы самостоятельно отвечаете за законность своей деятельности: регистрацию, налоги, необходимые разрешения.',
        ],
      },
      {
        heading: '5. Договорённости и оплата',
        paragraphs: [
          'Договор на работы и оплата заключаются напрямую между клиентом и мастером. Сервис не принимает платежи и не хранит деньги сторон.',
          'Споры о работах стороны решают между собой. Если поможет — напишите нам на {email}, мы постараемся помочь, но не обязаны разрешать спор.',
        ],
      },
      {
        heading: '6. Отзывы',
        paragraphs: [
          'Оставить отзыв можно только по завершённому заказу. Отзыв должен быть честным и по существу. Мы вправе скрыть отзыв с оскорблениями, ложной информацией или чужими персональными данными.',
        ],
      },
      {
        heading: '7. Что запрещено',
        items: [
          'Размещать ложную или вводящую в заблуждение информацию.',
          'Оскорблять других пользователей, рассылать спам и рекламу.',
          'Публиковать чужие персональные данные без согласия.',
          'Пытаться взломать сервис, обойти ограничения, массово собирать данные пользователей автоматическими средствами.',
        ],
      },
      {
        heading: '8. Блокировка',
        paragraphs: [
          'За нарушение этих правил мы можем скрыть материалы или заблокировать аккаунт. Заявки заблокированного пользователя перестают быть видны другим.',
        ],
      },
      {
        heading: '9. Ответственность',
        paragraphs: [
          'Сервис предоставляется «как есть». Мы стараемся, чтобы он работал без сбоев, но не гарантируем это и не отвечаем за убытки от перерывов в работе, за действия пользователей и за результат договорённостей между ними.',
        ],
      },
      {
        heading: '10. Изменения соглашения',
        paragraphs: [
          'Мы можем изменять соглашение. Новая редакция действует с даты, указанной вверху страницы. Если вы продолжаете пользоваться сервисом, значит, принимаете новую редакцию.',
        ],
      },
      {
        heading: '11. Применимое право',
        paragraphs: [
          'Соглашение регулируется законодательством Республики Узбекистан. Споры решаются переговорами, а если договориться не удалось — в суде по месту нахождения владельца сервиса.',
        ],
      },
      {
        heading: '12. Контакты',
        paragraphs: ['{operator}. {details}', 'Почта: {email}'],
      },
    ],
  },
  uz: {
    title: 'Foydalanuvchi kelishuvi',
    intro: 'Ushbu kelishuv siz va ishonchliusta ({site}) xizmatining egasi {operator} o‘rtasida tuziladi. Ro‘yxatdan o‘tib yoki xizmatdan foydalanib, siz uning shartlarini qabul qilasiz.',
    sections: [
      {
        heading: '1. Xizmat nima qiladi',
        paragraphs: [
          'ishonchliusta ta’mirni rejalashtirish va usta topishga yordam beradi: taxminiy narxni hisoblash, xona rejasini chizish, ishlar uchun ariza joylash, ustalardan takliflar olish va tanlangan usta bilan bog‘lanish.',
          'Xizmat — mijoz va usta uchrashadigan maydoncha. U ta’mir ishlarini bajarmaydi, mijoz va usta o‘rtasidagi shartnoma tomoni emas va ishlarning sifati, muddati va narxi uchun javob bermaydi.',
          'Kalkulyator va reja bo‘yicha smeta narxlari taxminiy bo‘lib, ishlarni shu narxda bajarish taklifi hisoblanmaydi.',
        ],
      },
      {
        heading: '2. Akkaunt',
        items: [
          'Ro‘yxatdan o‘tish — SMS kodi bilan tasdiqlangan telefon raqami va parol orqali.',
          'Parolning xavfsizligi va akkauntingizdan bajarilgan harakatlar uchun o‘zingiz javob berasiz.',
          'Haqqoniy ma’lumotlarni ko‘rsating. Bir kishi — bitta akkaunt; unda mijoz sifatida ham, usta sifatida ham ishlash mumkin.',
        ],
      },
      {
        heading: '3. Mijozlarga',
        items: [
          'Ishni halol tasvirlang: ish turi, hajmi, shahar, muddat, material kimniki. Ustalar aytadigan narx shunga bog‘liq.',
          'Faqat o‘z xonangiz rasmlarini joylang, hujjatlar va boshqa shaxsiy ma’lumotlarsiz.',
          'Ustani tanlash — sizning qaroringiz. Ish boshlanishidan oldin usta bilan narx, muddat va to‘lov tartibini kelishib oling.',
          'Ish bajarilgach, buni «Ishni qabul qilish» tugmasi bilan tasdiqlang.',
        ],
      },
      {
        heading: '4. Ustalarga',
        items: [
          'Profil, xizmatlar, narxlar va ish rasmlari haqqoniy bo‘lishi kerak. Portfoliodagi rasmlar — faqat o‘z ishlaringiz.',
          'Arizaga taklif — mijozga narx taklifingiz. Agar mijoz sizni tanlasa, kelishuvlarga rioya qiling.',
          'Faoliyatingizning qonuniyligi uchun o‘zingiz javob berasiz: ro‘yxatdan o‘tish, soliqlar, zarur ruxsatnomalar.',
        ],
      },
      {
        heading: '5. Kelishuvlar va to‘lov',
        paragraphs: [
          'Ishlar bo‘yicha shartnoma va to‘lov bevosita mijoz va usta o‘rtasida amalga oshiriladi. Xizmat to‘lovlarni qabul qilmaydi va tomonlarning pullarini saqlamaydi.',
          'Ishlar bo‘yicha nizolarni tomonlar o‘zaro hal qiladi. Kerak bo‘lsa, {email} manziliga yozing — yordam berishga harakat qilamiz, lekin nizoni hal qilishga majbur emasmiz.',
        ],
      },
      {
        heading: '6. Sharhlar',
        paragraphs: [
          'Sharhni faqat yakunlangan buyurtma bo‘yicha qoldirish mumkin. Sharh halol va mazmunli bo‘lishi kerak. Haqoratli, yolg‘on ma’lumotli yoki boshqalarning shaxsiy ma’lumotlari bor sharhni yashirish huquqiga egamiz.',
        ],
      },
      {
        heading: '7. Nima taqiqlanadi',
        items: [
          'Yolg‘on yoki chalg‘ituvchi ma’lumot joylash.',
          'Boshqa foydalanuvchilarni haqorat qilish, spam va reklama tarqatish.',
          'Boshqalarning shaxsiy ma’lumotlarini roziligisiz e’lon qilish.',
          'Xizmatni buzishga, cheklovlarni chetlab o‘tishga, foydalanuvchilar ma’lumotlarini avtomatik vositalar bilan ommaviy yig‘ishga urinish.',
        ],
      },
      {
        heading: '8. Bloklash',
        paragraphs: [
          'Ushbu qoidalar buzilsa, materiallarni yashirishimiz yoki akkauntni bloklashimiz mumkin. Bloklangan foydalanuvchining arizalari boshqalarga ko‘rinmay qoladi.',
        ],
      },
      {
        heading: '9. Javobgarlik',
        paragraphs: [
          'Xizmat «qanday bo‘lsa, shunday» taqdim etiladi. Uzluksiz ishlashiga harakat qilamiz, lekin buni kafolatlamaymiz va ishdagi uzilishlardan, foydalanuvchilarning harakatlaridan hamda ular o‘rtasidagi kelishuvlar natijasidan kelib chiqqan zararlar uchun javob bermaymiz.',
        ],
      },
      {
        heading: '10. Kelishuvga o‘zgartirishlar',
        paragraphs: [
          'Kelishuvni o‘zgartirishimiz mumkin. Yangi tahrir sahifa yuqorisida ko‘rsatilgan sanadan amal qiladi. Xizmatdan foydalanishni davom ettirsangiz, yangi tahrirni qabul qilgan bo‘lasiz.',
        ],
      },
      {
        heading: '11. Qo‘llaniladigan huquq',
        paragraphs: [
          'Kelishuv O‘zbekiston Respublikasi qonunchiligi bilan tartibga solinadi. Nizolar muzokaralar yo‘li bilan, kelishib bo‘lmasa — xizmat egasi joylashgan yerdagi sudda hal qilinadi.',
        ],
      },
      {
        heading: '12. Aloqa',
        paragraphs: ['{operator}. {details}', 'Pochta: {email}'],
      },
    ],
  },
}

export const PRIVACY: Record<'ru' | 'uz', InfoDoc> = {
  ru: {
    title: 'Политика конфиденциальности',
    intro: 'Здесь описано, какие данные собирает ishonchliusta ({site}), зачем, кому они видны и как ими управлять. Оператор персональных данных — {operator}.',
    sections: [
      {
        heading: '1. Какие данные мы храним',
        items: [
          'Номер телефона — для входа и подтверждения кодом из SMS.',
          'Пароль — только в виде необратимого хэша (argon2id); сам пароль мы не знаем и не храним.',
          'Профиль мастера: имя или название, описание, город и район работы, контактный телефон, фото профиля, услуги и цены, фото работ.',
          'Проекты: планы помещений, город и район объекта, выбранные работы и сметы.',
          'Заявки: вид работ, объём, описание, сроки, кто покупает материал, фото помещения.',
          'Отклики, заказы и отзывы.',
          'Технические данные: IP-адрес, время и адрес запросов к сайту — в журналах сервера, для безопасности и поиска ошибок.',
        ],
      },
      {
        heading: '2. Зачем',
        items: [
          'Регистрация, вход и защита аккаунта (в том числе ограничение числа попыток входа).',
          'Работа сервиса: публикация заявок, отклики, заказы, отзывы, расчёт смет.',
          'Связь клиента и выбранного им мастера.',
          'Поиск и исправление ошибок.',
        ],
      },
      {
        heading: '3. Кому что видно',
        items: [
          'Заявка видна всем посетителям сайта: вид работ, объём, город и район, описание, сроки, материал, фото, тип объекта и название комнаты. Имя и телефон клиента в заявке не показываются.',
          'Профиль мастера публичный: имя, описание, город, услуги и цены, отзывы, фото работ.',
          'Телефоны клиент и мастер видят друг у друга только после того, как клиент выбрал мастера, и только в этом заказе. В отменённом заказе телефоны скрываются.',
          'Отзыв по заказу видят участники заказа; отзывы о мастере показываются в его профиле.',
        ],
      },
      {
        heading: '4. Кому мы передаём данные',
        paragraphs: [
          'Мы не продаём и не передаём ваши данные для рекламы. Данные получают только: SMS-провайдер — номер телефона, чтобы отправить код; хостинг-провайдер, на серверах которого работает сайт; государственные органы — в случаях, прямо предусмотренных законом.',
        ],
      },
      {
        heading: '5. Где и сколько хранятся',
        paragraphs: [
          'Данные хранятся на серверах в Республике Узбекистан.',
          'Данные аккаунта хранятся, пока аккаунт существует. Резервные копии хранятся ограниченное время (до 14 дней) и затем удаляются. Журналы сервера хранятся ограниченное время.',
        ],
      },
      {
        heading: '6. Cookie и хранилище браузера',
        paragraphs: [
          'Для входа используется cookie с токеном сессии (HttpOnly — недоступен скриптам на странице). В хранилище браузера (localStorage) сохраняются язык, выбранный город, режим «клиент/мастер», а у незарегистрированных пользователей — черновик плана и работ. Рекламных и сторонних трекинговых cookie нет.',
        ],
      },
      {
        heading: '7. Ваши права',
        paragraphs: [
          'Вы можете узнать, какие ваши данные мы храним, исправить их или удалить аккаунт со всеми данными. Большую часть данных можно изменить в профиле; для остального и для удаления аккаунта напишите на {email} с номера телефона, привязанного к аккаунту, — ответим в течение 30 дней.',
        ],
      },
      {
        heading: '8. Безопасность',
        paragraphs: [
          'Сайт работает только по HTTPS, пароли хранятся в виде хэша, доступ к данным на сервере ограничен. Если вы заметили уязвимость — напишите на {email}.',
        ],
      },
      {
        heading: '9. Изменения политики',
        paragraphs: [
          'Мы можем обновлять политику. Новая редакция действует с даты, указанной вверху страницы.',
        ],
      },
      {
        heading: '10. Контакты',
        paragraphs: ['{operator}. {details}', 'Почта: {email}'],
      },
    ],
  },
  uz: {
    title: 'Maxfiylik siyosati',
    intro: 'Bu yerda ishonchliusta ({site}) qanday ma’lumotlarni, nima uchun yig‘ishi, ular kimga ko‘rinishi va ularni qanday boshqarish mumkinligi tasvirlangan. Shaxsiy ma’lumotlar operatori — {operator}.',
    sections: [
      {
        heading: '1. Qanday ma’lumotlarni saqlaymiz',
        items: [
          'Telefon raqami — kirish va SMS kodi bilan tasdiqlash uchun.',
          'Parol — faqat qaytarib bo‘lmaydigan xesh ko‘rinishida (argon2id); parolning o‘zini bilmaymiz va saqlamaymiz.',
          'Usta profili: ism yoki nom, tavsif, ish shahri va tumani, aloqa telefoni, profil rasmi, xizmatlar va narxlar, ish rasmlari.',
          'Loyihalar: xona rejalari, obyekt shahri va tumani, tanlangan ishlar va smetalar.',
          'Arizalar: ish turi, hajmi, tavsif, muddat, materialni kim sotib olishi, xona rasmlari.',
          'Takliflar, buyurtmalar va sharhlar.',
          'Texnik ma’lumotlar: IP-manzil, saytga so‘rovlar vaqti va manzili — xavfsizlik va xatolarni topish uchun server jurnallarida.',
        ],
      },
      {
        heading: '2. Nima uchun',
        items: [
          'Ro‘yxatdan o‘tish, kirish va akkauntni himoya qilish (jumladan, kirish urinishlari sonini cheklash).',
          'Xizmat ishlashi: arizalarni e’lon qilish, takliflar, buyurtmalar, sharhlar, smeta hisoblash.',
          'Mijozni u tanlagan usta bilan bog‘lash.',
          'Xatolarni topish va tuzatish.',
        ],
      },
      {
        heading: '3. Nima kimga ko‘rinadi',
        items: [
          'Ariza saytning barcha tashrif buyuruvchilariga ko‘rinadi: ish turi, hajmi, shahar va tuman, tavsif, muddat, material, rasmlar, obyekt turi va xona nomi. Mijozning ismi va telefoni arizada ko‘rsatilmaydi.',
          'Usta profili ochiq: ism, tavsif, shahar, xizmatlar va narxlar, sharhlar, ish rasmlari.',
          'Mijoz va usta bir-birining telefonini faqat mijoz ustani tanlaganidan keyin va faqat shu buyurtmada ko‘radi. Bekor qilingan buyurtmada telefonlar yashiriladi.',
          'Buyurtma bo‘yicha sharhni buyurtma ishtirokchilari ko‘radi; usta haqidagi sharhlar uning profilida ko‘rsatiladi.',
        ],
      },
      {
        heading: '4. Ma’lumotlarni kimga beramiz',
        paragraphs: [
          'Ma’lumotlaringizni sotmaymiz va reklama uchun bermaymiz. Ma’lumotlarni faqat quyidagilar oladi: SMS-provayder — kod yuborish uchun telefon raqami; sayt ishlaydigan serverlar egasi bo‘lgan xosting-provayder; davlat organlari — qonunda bevosita nazarda tutilgan hollarda.',
        ],
      },
      {
        heading: '5. Qayerda va qancha saqlanadi',
        paragraphs: [
          'Ma’lumotlar O‘zbekiston Respublikasidagi serverlarda saqlanadi.',
          'Akkaunt ma’lumotlari akkaunt mavjud ekan saqlanadi. Zaxira nusxalari cheklangan muddat (14 kungacha) saqlanadi, so‘ng o‘chiriladi. Server jurnallari cheklangan muddat saqlanadi.',
        ],
      },
      {
        heading: '6. Cookie va brauzer xotirasi',
        paragraphs: [
          'Kirish uchun sessiya tokeni bo‘lgan cookie ishlatiladi (HttpOnly — sahifadagi skriptlarga ochiq emas). Brauzer xotirasida (localStorage) til, tanlangan shahar, «mijoz/usta» rejimi, ro‘yxatdan o‘tmaganlarda esa reja va ishlar qoralamasi saqlanadi. Reklama va uchinchi tomon kuzatuv cookie’lari yo‘q.',
        ],
      },
      {
        heading: '7. Huquqlaringiz',
        paragraphs: [
          'Qaysi ma’lumotlaringizni saqlayotganimizni bilish, ularni tuzatish yoki akkauntni barcha ma’lumotlari bilan o‘chirish mumkin. Ko‘p ma’lumotlarni profilda o‘zgartirish mumkin; qolganlari va akkauntni o‘chirish uchun akkauntga bog‘langan telefon raqamini ko‘rsatib {email} manziliga yozing — 30 kun ichida javob beramiz.',
        ],
      },
      {
        heading: '8. Xavfsizlik',
        paragraphs: [
          'Sayt faqat HTTPS orqali ishlaydi, parollar xesh ko‘rinishida saqlanadi, serverdagi ma’lumotlarga kirish cheklangan. Zaiflikni sezsangiz — {email} manziliga yozing.',
        ],
      },
      {
        heading: '9. Siyosatga o‘zgartirishlar',
        paragraphs: [
          'Siyosatni yangilashimiz mumkin. Yangi tahrir sahifa yuqorisida ko‘rsatilgan sanadan amal qiladi.',
        ],
      },
      {
        heading: '10. Aloqa',
        paragraphs: ['{operator}. {details}', 'Pochta: {email}'],
      },
    ],
  },
}
