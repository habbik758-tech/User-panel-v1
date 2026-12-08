import type { AppLanguage } from '../types';

export const APP_NAME = 'ZoneX Arena';
export const BRAND_LOGO = '/assets/aistudio/file_00000000c48c8210ad608697e3ea85c9_fe179899.png';
export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/JbxJsCAqE5dD0qcf7SAGXd?s=cl&p=a&iam=2';
export const TELEGRAM_URL = 'https://t.me/skillbattleofficial';
export const SUPPORT_TELEGRAM_URL = 'https://t.me/+917854967349';
export const INSTAGRAM_URL = 'https://www.instagram.com/emotex_flow';
export const YOUTUBE_URL = 'https://www.youtube.com/@Skillbattle2';

export const IMAGES = {
  HERO_GUIDE: '/src/assets/images/hero_guide_banner_1795319702905.jpg',
  TOP_GAME: '/src/assets/images/top_game_card_1795319702926.jpg',
  WIN_TROPHY: '/src/assets/images/win_trophy_banner_1795319702593.jpg',
  BATTLE_ART: '/src/assets/images/tourney_battle_art_1795319703104.jpg',
  HEADSHOT_ART: '/src/assets/images/tourney_headshot_art_1795319702890.jpg',
  MORE_PROMO: '/src/assets/images/more_promo_art_1795319703088.jpg',
} as const;

export const COPY: Record<
  AppLanguage,
  {
    more: string;
    play: string;
    account: string;
    tournaments: string;
    contests: string;
    myMatches: string;
    noUpcoming: string;
    explore: string;
    topGames: string;
    skillsMeetRewards: string;
    myTournaments: string;
    playMoreWinMore: string;
    viewAll: string;
    joinCommunity: string;
    totalMatches: string;
    winRate: string;
    totalWinnings: string;
  }
> = {
  en: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'Tournaments',
    contests: 'Contests',
    myMatches: 'My Matches',
    noUpcoming: 'No upcoming matches. Join one!',
    explore: 'EXPLORE',
    topGames: 'TOP GAMES',
    skillsMeetRewards: 'Skills Meet Rewards',
    myTournaments: 'MY TOURNAMENTS',
    playMoreWinMore: 'Play More, Win More',
    viewAll: 'View All ›',
    joinCommunity: 'Join Our Community',
    totalMatches: 'Total Matches',
    winRate: 'Win Rate',
    totalWinnings: 'Total Winnings',
  },
  hi: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'टूर्नामेंट',
    contests: 'कॉन्टेस्ट',
    myMatches: 'मेरे मैच',
    noUpcoming: 'कोई आगामी मैच नहीं है। अभी जुड़ें!',
    explore: 'एक्सप्लोर',
    topGames: 'टॉप गेम्स',
    skillsMeetRewards: 'स्किल्स के साथ इनाम',
    myTournaments: 'मेरे टूर्नामेंट',
    playMoreWinMore: 'ज़्यादा खेलें, ज़्यादा जीतें',
    viewAll: 'सभी देखें ›',
    joinCommunity: 'कम्युनिटी से जुड़ें',
    totalMatches: 'कुल मैच',
    winRate: 'जीत प्रतिशत',
    totalWinnings: 'कुल जीत',
  },
  bn: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'টুর্নামেন্ট',
    contests: 'কনটেস্ট',
    myMatches: 'আমার ম্যাচ',
    noUpcoming: 'কোনো আসন্ন ম্যাচ নেই। এখনই যোগ দিন!',
    explore: 'এক্সপ্লোর',
    topGames: 'টপ গেমস',
    skillsMeetRewards: 'দক্ষতায় পুরস্কার',
    myTournaments: 'আমার টুর্নামেন্ট',
    playMoreWinMore: 'বেশি খেলুন, বেশি জিতুন',
    viewAll: 'সব দেখুন ›',
    joinCommunity: 'কমিউনিটিতে যোগ দিন',
    totalMatches: 'মোট ম্যাচ',
    winRate: 'জয়ের হার',
    totalWinnings: 'মোট জয়',
  },
  mr: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'स्पर्धा',
    contests: 'कॉन्टेस्ट',
    myMatches: 'माझे सामने',
    noUpcoming: 'कोणतेही आगामी सामने नाहीत. सहभागी व्हा!',
    explore: 'एक्सप्लोर',
    topGames: 'टॉप गेम्स',
    skillsMeetRewards: 'कौशल्यातून बक्षिसे',
    myTournaments: 'माझ्या स्पर्धा',
    playMoreWinMore: 'अधिक खेळा, अधिक जिंका',
    viewAll: 'सर्व पहा ›',
    joinCommunity: 'कम्युनिटीमध्ये सामील व्हा',
    totalMatches: 'एकूण सामने',
    winRate: 'विजय दर',
    totalWinnings: 'एकूण कमाई',
  },
  ta: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'போட்டிகள்',
    contests: 'கான்டெஸ்ட்',
    myMatches: 'என் போட்டிகள்',
    noUpcoming: 'வரவிருக்கும் போட்டிகள் இல்லை. இணையுங்கள்!',
    explore: 'ஆராய்க',
    topGames: 'சிறந்த கேம்கள்',
    skillsMeetRewards: 'திறனுக்கு பரிசுகள்',
    myTournaments: 'என் டோர்னமென்ட்கள்',
    playMoreWinMore: 'அதிகம் விளையாடு, அதிகம் வெல்',
    viewAll: 'அனைத்தும் ›',
    joinCommunity: 'சமூகத்தில் இணையுங்கள்',
    totalMatches: 'மொத்த போட்டிகள்',
    winRate: 'வெற்றி விகிதம்',
    totalWinnings: 'மொத்த வெற்றி',
  },
  te: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'టోర్నమెంట్లు',
    contests: 'కాంటెస్ట్లు',
    myMatches: 'నా మ్యాచ్‌లు',
    noUpcoming: 'రాబోయే మ్యాచ్‌లు లేవు. చేరండి!',
    explore: 'అన్వేషించండి',
    topGames: 'టాప్ గేమ్స్',
    skillsMeetRewards: 'నైపుణ్యానికి బహుమతులు',
    myTournaments: 'నా టోర్నమెంట్లు',
    playMoreWinMore: 'ఎక్కువ ఆడండి, ఎక్కువ గెలవండి',
    viewAll: 'అన్నీ చూడండి ›',
    joinCommunity: 'కమ్యూనిటీలో చేరండి',
    totalMatches: 'మొత్తం మ్యాచ్‌లు',
    winRate: 'గెలుపు రేటు',
    totalWinnings: 'మొత్తం గెలుపు',
  },
  gu: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'ટુર્નામેન્ટ્સ',
    contests: 'કોન્ટેસ્ટ',
    myMatches: 'મારી મેચ',
    noUpcoming: 'કોઈ આગામી મેચ નથી. જોડાઓ!',
    explore: 'એક્સપ્લોર',
    topGames: 'ટોપ ગેમ્સ',
    skillsMeetRewards: 'સ્કિલ સાથે ઇનામ',
    myTournaments: 'મારી ટુર્નામેન્ટ્સ',
    playMoreWinMore: 'વધુ રમો, વધુ જીતો',
    viewAll: 'બધું જુઓ ›',
    joinCommunity: 'કમ્યુનિટીમાં જોડાઓ',
    totalMatches: 'કુલ મેચ',
    winRate: 'જીતનો દર',
    totalWinnings: 'કુલ જીત',
  },
  pa: {
    more: 'More',
    play: 'Play',
    account: 'Account',
    tournaments: 'ਟੂਰਨਾਮੈਂਟ',
    contests: 'ਕਾਂਟੈਸਟ',
    myMatches: 'ਮੇਰੇ ਮੈਚ',
    noUpcoming: 'ਕੋਈ ਆਉਣ ਵਾਲਾ ਮੈਚ ਨਹੀਂ ਹੈ। ਸ਼ਾਮਲ ਹੋਵੋ!',
    explore: 'ਐਕਸਪਲੋਰ',
    topGames: 'ਟੌਪ ਗੇਮਾਂ',
    skillsMeetRewards: 'ਹੁਨਰ ਨਾਲ ਇਨਾਮ',
    myTournaments: 'ਮੇਰੇ ਟੂਰਨਾਮੈਂਟ',
    playMoreWinMore: 'ਵੱਧ ਖੇਡੋ, ਵੱਧ ਜਿੱਤੋ',
    viewAll: 'ਸਭ ਦੇਖੋ ›',
    joinCommunity: 'ਕਮਿਊਨਿਟੀ ਨਾਲ ਜੁੜੋ',
    totalMatches: 'ਕੁੱਲ ਮੈਚ',
    winRate: 'ਜਿੱਤ ਦਰ',
    totalWinnings: 'ਕੁੱਲ ਜਿੱਤ',
  },
};
