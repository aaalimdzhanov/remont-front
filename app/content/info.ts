// «Как это работает» и «Помощь» (pages/how-it-works.vue, pages/help.vue).
// Описывают то, что на сайте есть сейчас, — при изменении сценариев
// (новые статусы, оплата и т. п.) тексты нужно обновить.
import type { InfoDoc } from './types'

export const HOW_IT_WORKS: Record<'ru' | 'uz', InfoDoc> = {
  ru: {
    title: 'Как это работает',
    intro: 'ishonchliusta соединяет тех, кому нужен ремонт, и мастеров. Без посредников и без оплаты через сайт: вы договариваетесь напрямую.',
    sections: [
      {
        heading: 'Если вам нужен ремонт',
        items: [
          'Узнайте примерную стоимость в калькуляторе на главной — без регистрации.',
          'Нарисуйте план квартиры или дома: площади стен, пола и потолка посчитаются сами.',
          'Добавьте работы — например, «Паркет в гостиной». Объём возьмётся из плана.',
          'Разместите заявку: укажите город, сроки, чей материал, добавьте комментарий и фото.',
          'Мастера откликаются со своей ценой. Новые отклики отмечаются в «Мои заказы».',
          'Выберите мастера — откроется заказ с его телефоном. Договоритесь о деталях.',
          'Когда работа готова, нажмите «Принять работу» и оставьте отзыв.',
        ],
      },
      {
        heading: 'Если вы мастер',
        items: [
          'Создайте профиль мастера: имя, город, описание, фото.',
          'Добавьте услуги с ценами за единицу и фото своих работ — так клиенты найдут вас во вкладке «Мастера».',
          'Во вкладке «Заявки» выберите свой город и откликайтесь с ценой.',
          'Если клиент выбрал вас, в «Мои работы» появится заказ с телефоном клиента.',
          'Приступив к работе, нажмите «Начать работу». Клиент примет работу, когда вы закончите.',
          'Отзывы клиентов показываются в вашем профиле и помогают получать новые заказы.',
        ],
      },
      {
        heading: 'Сколько это стоит',
        paragraphs: [
          'Пользоваться сервисом бесплатно — и клиентам, и мастерам. Оплату за работы клиент и мастер обсуждают и проводят напрямую.',
        ],
      },
    ],
  },
  uz: {
    title: 'Bu qanday ishlaydi',
    intro: 'ishonchliusta ta’mir kerak bo‘lganlarni ustalar bilan bog‘laydi. Vositachilarsiz va sayt orqali to‘lovsiz: siz bevosita kelishasiz.',
    sections: [
      {
        heading: 'Agar sizga ta’mir kerak bo‘lsa',
        items: [
          'Bosh sahifadagi kalkulyatorda taxminiy narxni bilib oling — ro‘yxatdan o‘tmasdan.',
          'Kvartira yoki uy rejasini chizing: devor, pol va ship maydonlari o‘zi hisoblanadi.',
          'Ishlarni qo‘shing — masalan, «Mehmonxonada parket». Hajm rejadan olinadi.',
          'Ariza joylang: shahar, muddat, material kimniki ekanini ko‘rsating, izoh va rasmlar qo‘shing.',
          'Ustalar o‘z narxi bilan taklif yuboradi. Yangi takliflar «Mening buyurtmalarim»da belgilanadi.',
          'Ustani tanlang — uning telefoni bilan buyurtma ochiladi. Tafsilotlarni kelishib oling.',
          'Ish tayyor bo‘lgach, «Ishni qabul qilish» tugmasini bosing va sharh qoldiring.',
        ],
      },
      {
        heading: 'Agar siz usta bo‘lsangiz',
        items: [
          'Usta profilini yarating: ism, shahar, tavsif, rasm.',
          'Birlik narxi bilan xizmatlar va ish rasmlaringizni qo‘shing — mijozlar sizni «Ustalar» bo‘limida topadi.',
          '«Arizalar» bo‘limida shahringizni tanlang va narx bilan taklif yuboring.',
          'Mijoz sizni tanlasa, «Mening ishlarim»da mijoz telefoni bilan buyurtma paydo bo‘ladi.',
          'Ishni boshlaganingizda «Ishni boshlash» tugmasini bosing. Tugatganingizda mijoz ishni qabul qiladi.',
          'Mijozlar sharhlari profilingizda ko‘rsatiladi va yangi buyurtmalar olishga yordam beradi.',
        ],
      },
      {
        heading: 'Bu qancha turadi',
        paragraphs: [
          'Xizmatdan foydalanish bepul — mijozlar uchun ham, ustalar uchun ham. Ishlar uchun to‘lovni mijoz va usta bevosita kelishadi va amalga oshiradi.',
        ],
      },
    ],
  },
}

export const HELP: Record<'ru' | 'uz', InfoDoc> = {
  ru: {
    title: 'Помощь',
    intro: 'Ответы на частые вопросы. Не нашли ответ — напишите на {email}.',
    sections: [
      {
        heading: 'Насколько точна цена в калькуляторе?',
        paragraphs: ['Это ориентир по средним ценам. Точную цену называет мастер в отклике — она зависит от состояния помещения, материалов и сроков.'],
      },
      {
        heading: 'Почему заявку не видят мастера?',
        paragraphs: ['Проверьте, что заявка опубликована, а не осталась черновиком, и что в проекте указан город — мастера ищут работу в своём городе. Черновики видны только вам.'],
      },
      {
        heading: 'Кто видит мой телефон?',
        paragraphs: ['В заявке телефона нет. Его увидит только мастер, которого вы выбрали, и только в вашем общем заказе. Мастер в профиле сам решает, какой телефон указать.'],
      },
      {
        heading: 'Можно ли изменить заявку после публикации?',
        paragraphs: ['Да: на странице заявки нажмите «Изменить детали» — можно поменять сроки, материалы, комментарий и фото. Вид работ и объём меняются в проекте.'],
      },
      {
        heading: 'Как отменить заказ?',
        paragraphs: ['На странице заказа нажмите «Отменить». Отменить может и клиент, и мастер. После отмены телефоны сторон скрываются.'],
      },
      {
        heading: 'Как стать мастером?',
        paragraphs: ['Во вкладке «Мастера» нажмите «Стать мастером» и заполните профиль. Один аккаунт может работать и как клиент, и как мастер — режим переключается в меню профиля.'],
      },
      {
        heading: 'Забыл пароль',
        paragraphs: ['На странице входа нажмите «Забыли пароль?» — придёт код в SMS, и вы зададите новый пароль.'],
      },
      {
        heading: 'Как удалить аккаунт?',
        paragraphs: ['Напишите на {email} с номера, к которому привязан аккаунт, — удалим аккаунт и все данные.'],
      },
    ],
  },
  uz: {
    title: 'Yordam',
    intro: 'Tez-tez beriladigan savollarga javoblar. Javob topmasangiz — {email} manziliga yozing.',
    sections: [
      {
        heading: 'Kalkulyatordagi narx qanchalik aniq?',
        paragraphs: ['Bu o‘rtacha narxlar bo‘yicha mo‘ljal. Aniq narxni usta taklifida aytadi — u xona holati, materiallar va muddatga bog‘liq.'],
      },
      {
        heading: 'Nega arizani ustalar ko‘rmayapti?',
        paragraphs: ['Ariza qoralama bo‘lib qolmasdan e’lon qilinganini va loyihada shahar ko‘rsatilganini tekshiring — ustalar o‘z shahridan ish qidiradi. Qoralamalarni faqat siz ko‘rasiz.'],
      },
      {
        heading: 'Telefonimni kim ko‘radi?',
        paragraphs: ['Arizada telefon yo‘q. Uni faqat siz tanlagan usta va faqat umumiy buyurtmangizda ko‘radi. Usta profilida qaysi telefonni ko‘rsatishni o‘zi hal qiladi.'],
      },
      {
        heading: 'E’lon qilingandan keyin arizani o‘zgartirsa bo‘ladimi?',
        paragraphs: ['Ha: ariza sahifasida «Tafsilotlarni o‘zgartirish» tugmasini bosing — muddat, materiallar, izoh va rasmlarni o‘zgartirish mumkin. Ish turi va hajmi loyihada o‘zgartiriladi.'],
      },
      {
        heading: 'Buyurtmani qanday bekor qilish mumkin?',
        paragraphs: ['Buyurtma sahifasida «Bekor qilish» tugmasini bosing. Mijoz ham, usta ham bekor qila oladi. Bekor qilingach, tomonlarning telefonlari yashiriladi.'],
      },
      {
        heading: 'Qanday qilib usta bo‘lish mumkin?',
        paragraphs: ['«Ustalar» bo‘limida «Usta bo‘lish» tugmasini bosing va profilni to‘ldiring. Bitta akkaunt ham mijoz, ham usta sifatida ishlay oladi — rejim profil menyusida almashtiriladi.'],
      },
      {
        heading: 'Parolni unutdim',
        paragraphs: ['Kirish sahifasida «Parolni unutdingizmi?» tugmasini bosing — SMS orqali kod keladi va yangi parol o‘rnatasiz.'],
      },
      {
        heading: 'Akkauntni qanday o‘chirish mumkin?',
        paragraphs: ['Akkaunt bog‘langan raqamni ko‘rsatib {email} manziliga yozing — akkaunt va barcha ma’lumotlarni o‘chiramiz.'],
      },
    ],
  },
}
