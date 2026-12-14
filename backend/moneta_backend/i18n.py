"""English, Kazakh and Russian messages for the API.

The frontend sends `Accept-Language: kk` or `ru` when the student picks Қазақша or
Русский, and
LocaleMiddleware activates that language for the request. Messages are written in
English in the code and looked up here, so a missing translation falls back to English
instead of failing.

    tr("Add a statement for {label} from {day}.", label="Kaspi Gold", day=short_day(d))

Messages that come from Django, DRF or SimpleJWT (wrong password at login, a required
field) are translated by `exception_handler`, which looks up the rendered text.
"""

from django.utils import translation
from rest_framework.views import exception_handler as drf_exception_handler

from .i18n_ru import RU, RU_MONTHS

KK_MONTHS = (
    "қаңтар",
    "ақпан",
    "наурыз",
    "сәуір",
    "мамыр",
    "маусым",
    "шілде",
    "тамыз",
    "қыркүйек",
    "қазан",
    "қараша",
    "желтоқсан",
)

KK = {
    # Statement parsers
    "Supported: Kaspi Gold and Halyk card PDF statements in Russian, Kazakh or "
    "English.": "Kaspi Gold және Halyk картасының орыс, қазақ немесе ағылшын тіліндегі "
    "PDF үзінді көшірмелері оқылады.",
    "This looks like a Halyk statement, but not a card account statement.": (
        "Бұл Halyk құжатына ұқсайды, бірақ карт шоты бойынша үзінді көшірме емес."
    ),
    "This looks like a Kaspi file, but not a Kaspi Gold statement.": (
        "Бұл Kaspi файлына ұқсайды, бірақ Kaspi Gold үзінді көшірмесі емес."
    ),
    "This file doesn't look like a bank statement we can read.": (
        "Бұл файл біз оқи алатын банк үзінді көшірмесіне ұқсамайды."
    ),
    "{found} {supported} Download the statement from the bank app and try again.": (
        "{found} {supported} Үзінді көшірмені банк қосымшасынан жүктеп алып, "
        "қайталап көріңіз."
    ),
    "Upload the statement as a PDF file.": "Үзінді көшірмені PDF файл ретінде жүктеңіз.",
    "This statement is too long. Download one month at a time.": (
        "Бұл үзінді көшірме тым ұзын. Бір айлық үзінді көшірмені жүктеп алыңыз."
    ),
    "This PDF could not be read.": "Бұл PDF файлды оқу мүмкін болмады.",
    "Unreadable amount: {text}": "Соманы оқу мүмкін емес: {text}",
    "The statement period was not found. Download the full statement for the month "
    "from the bank app.": "Үзінді көшірменің кезеңі табылмады. Банк қосымшасынан айдың "
    "толық үзінді көшірмесін жүктеп алыңыз.",
    "1 row could not be read in this {bank} statement (first on {first}), so the "
    "totals would be incomplete and nothing was saved. Download the full statement "
    "again from the bank app and upload it. If the same rows still fail, the bank may "
    "have changed its layout.": "{bank} үзінді көшірмесінде {count} жол оқылмады "
    "({first} күні), сондықтан жиындар толық болмас еді, ештеңе сақталған жоқ. Толық "
    "үзінді көшірмені банк қосымшасынан қайта жүктеп алып, жүктеңіз. Сол жолдар тағы "
    "оқылмаса, банк үзінді көшірменің пішімін өзгерткен болуы мүмкін.",
    "{count} rows could not be read in this {bank} statement (first on {first}), so "
    "the totals would be incomplete and nothing was saved. Download the full statement "
    "again from the bank app and upload it. If the same rows still fail, the bank may "
    "have changed its layout.": "{bank} үзінді көшірмесінде {count} жол оқылмады "
    "(біріншісі {first} күні), сондықтан жиындар толық болмас еді, ештеңе сақталған "
    "жоқ. Толық үзінді көшірмені банк қосымшасынан қайта жүктеп алып, жүктеңіз. Сол "
    "жолдар тағы оқылмаса, банк үзінді көшірменің пішімін өзгерткен болуы мүмкін.",
    "No transactions were found in this Kaspi statement.": (
        "Бұл Kaspi үзінді көшірмесінен бірде-бір операция табылмады."
    ),
    "No transactions were found in this Halyk statement.": (
        "Бұл Halyk үзінді көшірмесінен бірде-бір операция табылмады."
    ),
    "The statement's balance goes from {opening} to {closing}, but the rows we read "
    "lead to {found}. Some rows may be missing or cut off. Nothing was saved: download "
    "the full statement again from the Kaspi app and upload it.": "Үзінді көшірме "
    "бойынша қалдық басында {opening}, соңында {closing}, ал біз оқыған жолдар бойынша "
    "{found} шығады. Кейбір жолдар жоқ немесе қиылған болуы мүмкін. Ештеңе сақталған "
    "жоқ: толық үзінді көшірмені Kaspi қосымшасынан қайта жүктеп алып, жүктеңіз.",
    "The statement says {label} total {expected}, but the rows we read add up to "
    "{found}. Some rows may be missing or cut off. Nothing was saved: download the full "
    "statement again from the Kaspi app and upload it.": "Үзінді көшірмеде «{label}» "
    "жиыны {expected}, ал біз оқыған жолдардың қосындысы {found}. Кейбір жолдар жоқ "
    "немесе қиылған болуы мүмкін. Ештеңе сақталған жоқ: толық үзінді көшірмені Kaspi "
    "қосымшасынан қайта жүктеп алып, жүктеңіз.",
    "Only statements for tenge accounts are supported.": (
        "Тек теңгелік шоттардың үзінді көшірмелері оқылады."
    ),
    # Import and intake
    "This is a {bank} statement, but the account “{label}” is {account_bank}.": (
        "Бұл {bank} үзінді көшірмесі, ал «{label}» шоты {account_bank} банкінде."
    ),
    "This statement is for card ••{last4}, but “{label}” is ••{account_last4}.": (
        "Бұл үзінді көшірме ••{last4} картасы бойынша, ал «{label}» — ••{account_last4}."
    ),
    "Declare at least one account.": "Кемінде бір шотты көрсетіңіз.",
    "Add a statement for {label} from {day}.": (
        "{label} үшін {day} күнінен бастап үзінді көшірме қосыңыз."
    ),
    "The {label} statement starts on {start}. It must start on {day}.": (
        "{label} үзінді көшірмесі {start} күні басталады. Ол {day} күні басталуы керек."
    ),
    "Enter the cash you spent, or 0 if you spent none. A blank field can't be "
    "counted.": "Жұмсаған қолма-қол ақшаңызды енгізіңіз, жұмсамасаңыз 0 жазыңыз. Бос "
    "өрісті есептеуге болмайды.",
    "Cash must be a number.": "Қолма-қол ақша сан болуы керек.",
    "Cash can't be negative.": "Қолма-қол ақша теріс бола алмайды.",
    "Later cash must be a number.": "Кейінгі қолма-қол ақша сан болуы керек.",
    "Later cash can't be negative.": "Кейінгі қолма-қол ақша теріс бола алмайды.",
    "Give the last date of the later cash period.": (
        "Кейінгі қолма-қол ақша кезеңінің соңғы күнін көрсетіңіз."
    ),
    "Later cash must cover dates after {day}.": (
        "Кейінгі қолма-қол ақша {day} күнінен кейінгі күндерге қатысты болуы керек."
    ),
    # Reviews, flags and transactions
    "Start a new review to add newer statements.": (
        "Жаңарақ үзінді көшірмелерді қосу үшін жаңа талдау бастаңыз."
    ),
    "Choose a PDF statement up to {mb} MB.": (
        "Көлемі {mb} МБ-қа дейінгі PDF үзінді көшірмені таңдаңыз."
    ),
    "Declare this account in the review first.": "Алдымен бұл шотты талдауға қосыңыз.",
    "This review is already calculated.": "Бұл талдау есептеліп қойған.",
    "Finish adding statements and cash first.": (
        "Алдымен үзінді көшірмелер мен қолма-қол ақшаны қосып болыңыз."
    ),
    "Answer the flagged items before the total is shown.": (
        "Жиынтық көрсетілу үшін белгіленген сұрақтарға жауап беріңіз."
    ),
    "Choose at least one account.": "Кемінде бір шотты таңдаңыз.",
    "The budget can't be negative.": "Бюджет теріс бола алмайды.",
    "This review is already calculated. Start a new review to change it.": (
        "Бұл талдау есептеліп қойған. Өзгерту үшін жаңа талдау бастаңыз."
    ),
    "Unknown category.": "Белгісіз санат.",
    "Keep event properties short and flat.": (
        "Оқиға қасиеттері қысқа әрі қарапайым болуы керек."
    ),
    "Finish the review first. Own transfers can be marked on the overview.": (
        "Алдымен талдауды аяқтаңыз. Өз аударымдарыңызды шолу бетінде белгілеуге болады."
    ),
    "Only transfers can be marked as your own. Purchases, withdrawals and refunds "
    "stay as they are.": "Тек аударымдарды өзіңіздікі деп белгілеуге болады. Сатып "
    "алулар, ақша шешу және қайтарулар өзгеріссіз қалады.",
    "This row isn't marked as your own transfer.": (
        "Бұл жол өз аударымыңыз ретінде белгіленбеген."
    ),
    "“{resolution}” doesn't answer a {type} flag.": (
        "«{resolution}» {type} сұрағына жауап емес."
    ),
    # Profile
    "Enter your name.": "Атыңызды енгізіңіз.",
    "An account with this email already exists.": (
        "Бұл email-мен тіркелгі бұрыннан бар."
    ),
    "This is already your email.": "Бұл қазір де сіздің email-іңіз.",
    "The password is not correct.": "Құпиясөз дұрыс емес.",
    "The current password is not correct.": "Ағымдағы құпиясөз дұрыс емес.",
    "Choose a password different from the current one.": (
        "Ағымдағыдан басқа құпиясөз таңдаңыз."
    ),
    "This link has expired. Ask for a new one in Settings.": (
        "Сілтеменің мерзімі өтіп кетті. Баптаулардан жаңасын сұраңыз."
    ),
    "This link is not valid. Copy the whole link from the email.": (
        "Сілтеме жарамсыз. Хаттағы сілтемені толығымен көшіріңіз."
    ),
    "This link is no longer valid. Use the link from your latest request.": (
        "Бұл сілтеме енді жарамсыз. Соңғы сұрауыңыздағы сілтемені ашыңыз."
    ),
    "This link is not valid or has expired. Ask for a new one.": (
        "Бұл сілтеме жарамсыз немесе мерзімі өтіп кетті. Жаңасын сұраңыз."
    ),
    "Reset your MONETA password": "MONETA құпия сөзін қалпына келтіру",
    "Confirm your new MONETA email": "MONETA үшін жаңа email-ді растаңыз",
    "Confirm your new email": ("Жаңа email-ді растаңыз"),
    "Open the link within 24 hours to log in to MONETA with this address.": (
        "Осы мекенжаймен MONETA-ға кіру үшін сілтемені 24 сағат ішінде ашыңыз."
    ),
    "Confirm email": ("Email-ді растау"),
    "If it wasn't you, ignore this email. Nothing changes until the link is opened.": (
        "Бұл сіз болмасаңыз, хатты елемеңіз. Сілтеме ашылмайынша ештеңе өзгермейді."
    ),
    "Reset your password": ("Құпия сөзді қалпына келтіру"),
    "The link works once, for {minutes} minutes.": (
        "Сілтеме бір рет қана, {minutes} минут ішінде жұмыс істейді."
    ),
    "Choose a new password": ("Жаңа құпия сөз таңдау"),
    "If it wasn't you, ignore this email. Your password stays the same.": (
        "Бұл сіз болмасаңыз, хатты елемеңіз. Құпия сөзіңіз өзгермейді."
    ),
    "If the button doesn't work, copy this link into your browser:": (
        "Батырма жұмыс істемесе, сілтемені браузерге көшіріңіз:"
    ),
    "You get this email because of an action in your MONETA account.": (
        "Бұл хат MONETA тіркелгіңіздегі әрекетке байланысты жіберілді."
    ),
    # Django, DRF and SimpleJWT messages, matched after rendering
    "No active account found with the given credentials": (
        "Бұл email мен құпиясөзге сәйкес тіркелгі табылмады."
    ),
    "This field is required.": "Бұл өрісті толтыру міндетті.",
    "This field may not be blank.": "Бұл өріс бос болмауы керек.",
    "This field may not be null.": "Бұл өріс бос болмауы керек.",
    "Enter a valid email address.": "Дұрыс email мекенжайын енгізіңіз.",
    "A valid number is required.": "Дұрыс сан енгізіңіз.",
    "A valid integer is required.": "Бүтін сан енгізіңіз.",
    "This password is too short. It must contain at least 8 characters.": (
        "Құпиясөз тым қысқа. Кемінде 8 таңба болуы керек."
    ),
    "This password is too common.": "Бұл құпиясөз тым көп қолданылады.",
    "Ensure this field has no more than 150 characters.": (
        "Бұл өрісте 150 таңбадан артық болмауы керек."
    ),
    "Authentication credentials were not provided.": "Жүйеге кіру қажет.",
    "Given token not valid for any token type": "Сессия аяқталды. Қайта кіріңіз.",
    "Token is invalid or expired": "Сессия аяқталды. Қайта кіріңіз.",
    "Not found.": "Табылмады.",
    "No file was submitted.": "Файл жіберілмеді.",
    "The submitted file is empty.": "Жіберілген файл бос.",
    "Unknown instrument.": "Белгісіз құрал.",
    "Choose one of the offered periods.": "Ұсынылған кезеңдердің бірін таңдаңыз.",
}


TRANSLATIONS = {"kk": (KK, KK_MONTHS), "ru": (RU, RU_MONTHS)}


def _active():
    """(messages, month names) for the request's language, or None for English."""
    return TRANSLATIONS.get((translation.get_language() or "")[:2])


def tr(message, **values):
    """Translate an English message for the active language and fill in `values`."""
    active = _active()
    text = active[0].get(message, message) if active else message
    return text.format(**values) if values else text


def short_day(day):
    """'05 Oct' in English, '5 қазан' in Kazakh, '5 октября' in Russian."""
    active = _active()
    if active:
        return f"{day.day} {active[1][day.month - 1]}"
    return f"{day:%d %b}"


def _translate(data, messages):
    if isinstance(data, str):
        translated = messages.get(str(data))
        if translated is None:
            return data
        # Keep DRF's ErrorDetail type (and its code) when there is one.
        code = getattr(data, "code", None)
        return type(data)(translated, code) if code is not None else translated
    if isinstance(data, list):
        return [_translate(item, messages) for item in data]
    if isinstance(data, dict):
        return {key: _translate(value, messages) for key, value in data.items()}
    return data


def exception_handler(exc, context):
    """DRF's handler, with framework messages translated for the request's language."""
    response = drf_exception_handler(exc, context)
    active = _active()
    if response is not None and active:
        response.data = _translate(response.data, active[0])
    return response
