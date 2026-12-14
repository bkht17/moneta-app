"""Kind and category rules for imported rows.

Categories are a starting point only: the student can change any of them (F2), and
that changes category totals but never total spending.
"""

from ..models import Kind

CASH_CATEGORY = "Cash, unspecified"
TRANSFERS_TO_PEOPLE = "Transfers to people"
OTHER = "Other"

CATEGORIES = [
    "Groceries",
    "Cafés",
    "Food delivery",
    "Transport",
    "Study",
    "Subscriptions",
    "Clothing",
    "Health",
    "Mobile and internet",
    "Entertainment",
    "Household",
    "Electronics",
    "Beauty and care",
    "Sports and fitness",
    "Travel",
    "Bills and utilities",
    TRANSFERS_TO_PEOPLE,
    OTHER,
]

OWN_TRANSFERS = "Own transfers"

# Checked in order; broad words such as "магазин" come last so that a more specific
# rule wins first.
KEYWORDS = [
    (
        "Food delivery",
        ("glovo", "wolt", "yandex eda", "яндекс еда", "chocofood", "доставка еды"),
    ),
    (
        "Transport",
        (
            "yandex go",
            "yandex.go",
            "taxi",
            "такси",
            "onay",
            "uber",
            "indrive",
            "bolt",
            "азс",
            "helios",
            "sinooil",
            "qazaq oil",
            "petrol",
            "автобус",
            "парковк",
        ),
    ),
    (
        "Travel",
        (
            "air astana",
            "airastana",
            "scat",
            "qazaq air",
            "bek air",
            "aviata",
            "chocotravel",
            "booking",
            "airbnb",
            "hotel",
            "отель",
            "hostel",
            "хостел",
            "ktz",
            "железнодор",
            "авиа",
            "aeroflot",
            "flydubai",
        ),
    ),
    (
        "Cafés",
        (
            "coffee",
            "кофе",
            "cafe",
            "café",
            "кафе",
            "starbucks",
            "lanzhou",
            "pizza",
            "пицц",
            "dodo",
            "додо",
            "popeyes",
            "kfc",
            "burger",
            "бургер",
            "restaurant",
            "ресторан",
            "doner",
            "донер",
            "шаурм",
            "mcdonald",
            "burger king",
            "subway",
            "bahandi",
            "salam bro",
            "sushi",
            "суши",
            "bistro",
            "bakery",
            "пекарн",
            "кондитер",
            "чайхан",
            "шашлык",
        ),
    ),
    (
        "Study",
        (
            "copy",
            "print",
            "book",
            "kitap",
            "univer",
            "университет",
            "kbtu",
            "coursera",
            "вуз",
            "колледж",
            "college",
            "stepik",
            "udemy",
            "skillbox",
            "ielts",
            "toefl",
            "british council",
            "duolingo",
            "канцеляр",
            "stationery",
        ),
    ),
    (
        "Subscriptions",
        (
            "spotify",
            "yandex plus",
            "яндекс плюс",
            "netflix",
            "apple.com",
            "icloud",
            "anthropic",
            "openai",
            "chatgpt",
            "github",
            "google one",
            "google play",
            "youtube",
            "notion",
            "figma",
            "adobe",
            "microsoft",
            "apple music",
            "vpn",
        ),
    ),
    (
        "Clothing",
        (
            "zara",
            "lc waikiki",
            "clothing",
            "одежд",
            "adidas",
            "nike",
            "bershka",
            "h&m",
            "mango",
            "sinsay",
            "обувь",
        ),
    ),
    (
        "Health",
        (
            "аптека",
            "pharm",
            "clinic",
            "клиника",
            "europharma",
            "sadykhan",
            "стоматолог",
            "dental",
            "hospital",
            "больниц",
            "лаборатор",
            "invivo",
            "invitro",
            "медцентр",
            "vitamin",
        ),
    ),
    (
        "Mobile and internet",
        ("beeline", "kcell", "activ", "tele2", "altel", "kazakhtelecom"),
    ),
    (
        "Entertainment",
        (
            "kino",
            "cinema",
            "steam",
            "playstation",
            "xbox",
            "nintendo",
            "roblox",
            "epic games",
            "bowling",
            "боулинг",
            "karaoke",
            "караоке",
            "ticketon",
            "концерт",
            "театр",
            "theatre",
        ),
    ),
    (
        "Electronics",
        (
            "sulpak",
            "сулпак",
            "technodom",
            "технодом",
            "mechta",
            "samsung",
            "xiaomi",
            "белый ветер",
            "electronics",
            "электроник",
            "iphone",
            "macbook",
        ),
    ),
    (
        "Sports and fitness",
        (
            "sportmaster",
            "спортмастер",
            "decathlon",
            "fitness",
            "фитнес",
            "world class",
            "gym",
            "спортзал",
            "crossfit",
            "бассейн",
        ),
    ),
    (
        "Beauty and care",
        (
            "sephora",
            "золотое яблоко",
            "летуаль",
            "letual",
            "парикмахер",
            "барбер",
            "barber",
            "салон красоты",
            "beauty",
            "косметик",
            "маникюр",
        ),
    ),
    (
        "Bills and utilities",
        (
            "коммунал",
            "квартплат",
            "жкх",
            "водоканал",
            "алсеко",
            "alseco",
            "энергосбыт",
            "теплоэнерго",
            "домофон",
        ),
    ),
    (
        "Household",
        (
            "fix price",
            "fixprice",
            "ikea",
            "jysk",
            "leroy",
            "леруа",
            "hoff",
            "мебел",
            "хозяйственн",
            "строительн",
            "сантехник",
        ),
    ),
    (
        "Groceries",
        (
            "magnum",
            "small",
            "galmart",
            "anvar",
            "ramstore",
            "супермаркет",
            "продукт",
            "korzinka",
            "arbuz",
            "airba fresh",
            "toimart",
            "dastarkhan",
            "рынок",
            "базар",
            "market",
            "маркет",
            "магазин",
        ),
    ),
]

ATM_WORDS = ("atm", "банкомат")
# Money borrowed arrives as a top-up or a payment in; it is not income (A7).
LOAN_WORDS = ("кредит", "несие", "займ", "заём", "loan")


# Money moved between the student's own accounts in one bank (Kaspi: to and from a
# Kaspi Deposit). Neither spending nor income.
OWN_ACCOUNT_OPERATIONS = ("поступление со своего счёта", "перевод на свой счёт")


def kind_for(operation, amount, description=""):
    op = operation.lower()
    if op in OWN_ACCOUNT_OPERATIONS:
        return Kind.OWN_TRANSFER
    if op.startswith("снятие"):
        return Kind.WITHDRAWAL
    if op.startswith("возврат"):
        return Kind.REFUND
    lowered = description.lower()
    if amount > 0 and any(word in lowered for word in LOAN_WORDS):
        return Kind.LOAN
    if op.startswith("перевод"):
        return Kind.TRANSFER_IN if amount > 0 else Kind.TRANSFER_OUT
    if op.startswith("пополнение"):
        # Cash paid in at an ATM is the student's own money, not income.
        if any(word in lowered for word in ATM_WORDS):
            return Kind.OWN_TRANSFER
        return Kind.TRANSFER_IN
    if amount > 0:
        return Kind.INCOME
    return Kind.PURCHASE


def category_for(kind, description):
    if kind == Kind.TRANSFER_OUT:
        return TRANSFERS_TO_PEOPLE
    if kind == Kind.OWN_TRANSFER:
        return OWN_TRANSFERS
    lowered = description.lower()
    for category, words in KEYWORDS:
        if any(word in lowered for word in words):
            return category
    return OTHER
