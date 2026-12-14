
const TOKEN = process.env.BALE_BOT_TOKEN;

if (!TOKEN) {
  throw new Error("BALE_BOT_TOKEN تنظیم نشده است.");
}

const API = `https://tapi.bale.ai/bot${TOKEN}`;
let offset = 0;

// ماه‌های گاهشماری خورشیدی
const MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر",
  "مرداد", "شهریور", "مهر", "آبان",
  "آذر", "دی", "بهمن", "اسفند"
];

// فهرست تولدهای اعضای دورهمی
const birthdays = [
  ["زهرا چیت سازی", 9, 26],
  ["ندا محمدی", 10, 2],
  ["ملیکا حیدری", 10, 7],
  ["سید علی هاشمی", 10, 24],
  ["فاطمه چیت ساز", 11, 1],
  ["رادوین آریایی", 11, 8],
  ["فاطمه ملا محمدی", 11, 16],
  ["سمیه حقیقی", 11, 28],
  ["علیرضا رزاقی", 12, 15],
  ["عرفان ظریفی", 12, 20],
  ["محمد مهدی ظریفی", 1, 4],
  ["مریم آریایی", 2, 3],
  ["سید محمد هاشمی", 2, 22],
  ["محمد ظریفی", 2, 24],
  ["رسول آریایی", 3, 1],
  ["مریلا ظریفی", 3, 12],
  ["پرهام عرب حنایی", 3, 27],
  ["سامین ظریفی", 4, 5],
  ["جواد ملا حاجی علی محمدی", 4, 28],
  ["الهام بهتری نژاد", 5, 26],
  ["ابراهیم عرب حنایی", 6, 14],
  ["آرمیتا حیدری", 6, 17],
  ["وحید رزاقی", 7, 19],
  ["آنیسا رزاقی", 8, 5],
  ["جواد حیدری", 8, 23],
  ["عاطفه محبتی", 8, 24],
  ["ابوذر ظریفی", 8, 29],
  ["فریماه ملا محمدی", 9, 9]
];

async function request(method, data = {}) {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(45000)
  });

  const result = await response.json();

  if (!result.ok) {
    throw new Error(result.description || `خطا در ${method}`);
  }

  return result.result;
}

// تبدیل تاریخ خورشیدی به شماره روز سال
function dayOfYear(month, day) {
  const monthDays = [31,31,31,31,31,31,30,30,30,30,30,29];
  return monthDays.slice(0, month - 1).reduce((a, b) => a + b, 0) + day;
}

// تعیین تاریخ امروز با گاهشماری خورشیدی
function todaySolar() {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Tehran"
  }).formatToParts(new Date());

  const get = type => Number(parts.find(p => p.type === type).value);

  return {
    year: get("year"),
    month: get("month"),
    day: get("day")
  };
}

// محاسبه روزهای مانده تا تولد
function getCountdowns() {
  const today = todaySolar();
  const todayNumber = dayOfYear(today.month, today.day);

  return birthdays.map(([name, month, day]) => {
    const birthdayNumber = dayOfYear(month, day);

    let remaining = birthdayNumber - todayNumber;

    if (remaining < 0) {
      remaining += 365;
    }

    return {
      name,
      month,
      day,
      remaining
    };
  }).sort((a, b) => a.remaining - b.remaining);
}

async function sendCountdown(chatId) {
  const list = getCountdowns();

  const lines = list.map((person, index) => {
    const date = `${person.day} ${MONTHS[person.month - 1]}`;
    const days = person.remaining === 0
      ? "امروز تولدشه! 🎉"
      : `${person.remaining} روز`;

    return `${index + 1}. ${person.name}\n🎂 ${date} | ${days}`;
  });

  const message = [
    "🎂 روزشمار تولدهای دورهمی",
    "",
    ...lines
  ].join("\n\n");

  await request("sendMessage", {
    chat_id: chatId,
    text: message
  });
}

async function handleMessage(message) {
  const chatId = message.chat.id;
  const text = (message.text || "").trim();

  if (text === "/start") {
    await request("sendMessage", {
      chat_id: chatId,
      text: "درود! 🌱\nبه ربات تقویم دورهمی خوش آمدی.\n\nدستورها:\n/id\n/groupid\n/روزشمار"
    });
    return;
  }

  if (text === "/id") {
    await request("sendMessage", {
      chat_id: chatId,
      text: `شناسهٔ این گفت‌وگو:\n${chatId}`
    });
    return;
  }

  if (text === "/groupid") {
    await request("sendMessage", {
      chat_id: chatId,
      text: `شناسهٔ این گروه:\n${chatId}`
    });
    return;
  }

  if (text === "/روزشمار") {
    await sendCountdown(chatId);
    return;
  }
}

async function main() {
  console.log("ربات تقویم دورهمی راه‌اندازی شد.");

  while (true) {
    try {
      const updates = await request("getUpdates", {
        offset,
        timeout: 25,
        limit: 50
      });

      for (const update of updates) {
        offset = update.update_id + 1;

        if (update.message) {
          await handleMessage(update.message);
        }
      }
    } catch (error) {
      console.error("خطا:", error.message);
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}

main();
