"""Russian API messages, keyed by the English text in the code (see i18n.py).

Terms: review = разбор, overview = обзор, statement = выписка, account = счёт.
"""

# Genitive, as used after a day number: "5 октября".
RU_MONTHS = (
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря",
)

_UNREADABLE = (
    "В выписке {bank} не удалось прочитать строк: {count} (первая — {first}), поэтому "
    "итоги были бы неполными, и ничего не сохранено. Скачайте полную выписку из "
    "приложения банка ещё раз и загрузите её. Если те же строки снова не читаются, "
    "возможно, банк изменил формат выписки."
)

RU = {
    # Statement parsers
    "Supported: Kaspi Gold and Halyk card PDF statements in Russian, Kazakh or "
    "English.": "Поддерживаются PDF-выписки Kaspi Gold и карт Halyk на русском, "
    "казахском или английском.",
    "This looks like a Halyk statement, but not a card account statement.": (
        "Похоже на документ Halyk, но это не выписка по карточному счёту."
    ),
    "This looks like a Kaspi file, but not a Kaspi Gold statement.": (
        "Похоже на файл Kaspi, но это не выписка Kaspi Gold."
    ),
    "This file doesn't look like a bank statement we can read.": (
        "Этот файл не похож на банковскую выписку, которую мы умеем читать."
    ),
    "{found} {supported} Download the statement from the bank app and try again.": (
        "{found} {supported} Скачайте выписку из приложения банка и попробуйте снова."
    ),
    "Upload the statement as a PDF file.": "Загрузите выписку в формате PDF.",
    "This statement is too long. Download one month at a time.": (
        "Выписка слишком длинная. Скачивайте выписку за один месяц."
    ),
    "This PDF could not be read.": "Не удалось прочитать этот PDF.",
    "Unreadable amount: {text}": "Не удалось прочитать сумму: {text}",
    "The statement period was not found. Download the full statement for the month "
    "from the bank app.": "Период выписки не найден. Скачайте полную выписку за месяц "
    "из приложения банка.",
    "1 row could not be read in this {bank} statement (first on {first}), so the "
    "totals would be incomplete and nothing was saved. Download the full statement "
    "again from the bank app and upload it. If the same rows still fail, the bank may "
    "have changed its layout.": _UNREADABLE,
    "{count} rows could not be read in this {bank} statement (first on {first}), so "
    "the totals would be incomplete and nothing was saved. Download the full statement "
    "again from the bank app and upload it. If the same rows still fail, the bank may "
    "have changed its layout.": _UNREADABLE,
    "No transactions were found in this Kaspi statement.": (
        "В этой выписке Kaspi не найдено ни одной операции."
    ),
    "No transactions were found in this Halyk statement.": (
        "В этой выписке Halyk не найдено ни одной операции."
    ),
    "The statement's balance goes from {opening} to {closing}, but the rows we read "
    "lead to {found}. Some rows may be missing or cut off. Nothing was saved: download "
    "the full statement again from the Kaspi app and upload it.": "По выписке остаток "
    "меняется с {opening} до {closing}, а по прочитанным строкам получается {found}. "
    "Возможно, часть строк отсутствует или обрезана. Ничего не сохранено: скачайте "
    "полную выписку из приложения Kaspi ещё раз и загрузите её.",
    "The statement says {label} total {expected}, but the rows we read add up to "
    "{found}. Some rows may be missing or cut off. Nothing was saved: download the full "
    "statement again from the Kaspi app and upload it.": "В выписке итог «{label}» — "
    "{expected}, а прочитанные строки дают {found}. Возможно, часть строк отсутствует "
    "или обрезана. Ничего не сохранено: скачайте полную выписку из приложения Kaspi "
    "ещё раз и загрузите её.",
    "Only statements for tenge accounts are supported.": (
        "Поддерживаются только выписки по счетам в тенге."
    ),
    # Import and intake
    "This is a {bank} statement, but the account “{label}” is {account_bank}.": (
        "Это выписка {bank}, а счёт «{label}» — {account_bank}."
    ),
    "This statement is for card ••{last4}, but “{label}” is ••{account_last4}.": (
        "Эта выписка по карте ••{last4}, а «{label}» — ••{account_last4}."
    ),
    "Declare at least one account.": "Укажите хотя бы один счёт.",
    "Add a statement for {label} from {day}.": "Добавьте выписку {label} с {day}.",
    "The {label} statement starts on {start}. It must start on {day}.": (
        "Выписка {label} начинается {start}. Она должна начинаться {day}."
    ),
    "Enter the cash you spent, or 0 if you spent none. A blank field can't be "
    "counted.": "Введите потраченные наличные или 0, если не тратили. Пустое поле "
    "нельзя учесть.",
    "Cash must be a number.": "Наличные должны быть числом.",
    "Cash can't be negative.": "Наличные не могут быть отрицательными.",
    "Later cash must be a number.": "Наличные за следующий период должны быть числом.",
    "Later cash can't be negative.": (
        "Наличные за следующий период не могут быть отрицательными."
    ),
    "Give the last date of the later cash period.": (
        "Укажите последний день следующего периода наличных."
    ),
    "Later cash must cover dates after {day}.": (
        "Наличные за следующий период должны относиться к датам после {day}."
    ),
    # Reviews, flags and transactions
    "Start a new review to add newer statements.": (
        "Чтобы добавить более новые выписки, начните новый разбор."
    ),
    "Choose a PDF statement up to {mb} MB.": "Выберите PDF-выписку размером до {mb} МБ.",
    "Declare this account in the review first.": "Сначала добавьте этот счёт в разбор.",
    "This review is already calculated.": "Этот разбор уже рассчитан.",
    "Finish adding statements and cash first.": (
        "Сначала добавьте все выписки и наличные."
    ),
    "Answer the flagged items before the total is shown.": (
        "Ответьте на отмеченные вопросы, чтобы увидеть итог."
    ),
    "Choose at least one account.": "Выберите хотя бы один счёт.",
    "The budget can't be negative.": "Бюджет не может быть отрицательным.",
    "This review is already calculated. Start a new review to change it.": (
        "Этот разбор уже рассчитан. Чтобы что-то изменить, начните новый разбор."
    ),
    "Unknown category.": "Неизвестная категория.",
    "Keep event properties short and flat.": (
        "Свойства события должны быть короткими и простыми."
    ),
    "Finish the review first. Own transfers can be marked on the overview.": (
        "Сначала завершите разбор. Свои переводы можно отметить на странице обзора."
    ),
    "Only transfers can be marked as your own. Purchases, withdrawals and refunds "
    "stay as they are.": "Своими можно отметить только переводы. Покупки, снятия и "
    "возвраты остаются как есть.",
    "This row isn't marked as your own transfer.": (
        "Эта строка не отмечена как ваш перевод."
    ),
    "“{resolution}” doesn't answer a {type} flag.": (
        "«{resolution}» не подходит как ответ на вопрос {type}."
    ),
    # Profile
    "Enter your name.": "Введите имя.",
    "An account with this email already exists.": (
        "Аккаунт с таким email уже существует."
    ),
    "This is already your email.": "Это уже ваш email.",
    "The password is not correct.": "Неверный пароль.",
    "The current password is not correct.": "Текущий пароль неверный.",
    "Choose a password different from the current one.": (
        "Выберите пароль, отличный от текущего."
    ),
    "This link has expired. Ask for a new one in Settings.": (
        "Срок действия ссылки истёк. Запросите новую в настройках."
    ),
    "This link is not valid. Copy the whole link from the email.": (
        "Ссылка недействительна. Скопируйте ссылку из письма целиком."
    ),
    "This link is no longer valid. Use the link from your latest request.": (
        "Эта ссылка больше не действует. Используйте ссылку из последнего запроса."
    ),
    "This link is not valid or has expired. Ask for a new one.": (
        "Эта ссылка недействительна или устарела. Запросите новую."
    ),
    "Reset your MONETA password": "Сброс пароля MONETA",
    "Confirm your new MONETA email": "Подтвердите новый email в MONETA",
    "Confirm your new email": ("Подтвердите новый email"),
    "Open the link within 24 hours to log in to MONETA with this address.": (
        "Откройте ссылку в течение 24 часов, чтобы входить в MONETA с этим адресом."
    ),
    "Confirm email": ("Подтвердить email"),
    "If it wasn't you, ignore this email. Nothing changes until the link is opened.": (
        "Если это были не вы, проигнорируйте письмо. Пока ссылка не открыта, ничего не изменится."
    ),
    "Reset your password": ("Сброс пароля"),
    "The link works once, for {minutes} minutes.": (
        "Ссылка одноразовая и действует {minutes} минут."
    ),
    "Choose a new password": ("Выбрать новый пароль"),
    "If it wasn't you, ignore this email. Your password stays the same.": (
        "Если это были не вы, проигнорируйте письмо. Пароль останется прежним."
    ),
    "If the button doesn't work, copy this link into your browser:": (
        "Если кнопка не работает, скопируйте ссылку в браузер:"
    ),
    "You get this email because of an action in your MONETA account.": (
        "Вы получили это письмо из-за действия в вашем аккаунте MONETA."
    ),
    # Django, DRF and SimpleJWT messages, matched after rendering
    "No active account found with the given credentials": (
        "Аккаунт с таким email и паролем не найден."
    ),
    "This field is required.": "Это поле обязательно.",
    "This field may not be blank.": "Это поле не может быть пустым.",
    "This field may not be null.": "Это поле не может быть пустым.",
    "Enter a valid email address.": "Введите правильный email.",
    "A valid number is required.": "Введите число.",
    "A valid integer is required.": "Введите целое число.",
    "This password is too short. It must contain at least 8 characters.": (
        "Пароль слишком короткий. Нужно не меньше 8 символов."
    ),
    "This password is too common.": "Этот пароль слишком распространён.",
    "Ensure this field has no more than 150 characters.": (
        "В этом поле должно быть не больше 150 символов."
    ),
    "Authentication credentials were not provided.": "Нужно войти в аккаунт.",
    "Given token not valid for any token type": "Сессия истекла. Войдите снова.",
    "Token is invalid or expired": "Сессия истекла. Войдите снова.",
    "Not found.": "Не найдено.",
    "No file was submitted.": "Файл не отправлен.",
    "The submitted file is empty.": "Отправленный файл пустой.",
    "Unknown instrument.": "Неизвестный инструмент.",
    "Choose one of the offered periods.": "Выберите один из предложенных периодов.",
}
