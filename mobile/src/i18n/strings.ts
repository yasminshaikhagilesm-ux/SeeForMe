import { AssistantState, FeatureMode, LanguageCode } from '@/types/seeforme';

export interface LanguagePack {
  code: LanguageCode;
  label: string;
  speechLocale: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  tagline: string;
  tabs: {
    home: string;
    explore: string;
    history: string;
    profile: string;
  };
  assistantStates: Record<AssistantState, string>;
  home: {
    mainButtonTitle: string;
    mainButtonHint: string;
    voiceAskPlaceholder: string;
    captureAndAsk: string;
    askFollowUp: string;
    stopSpeaking: string;
    quickShortcuts: string;
    recentActivity: string;
    offlineNotice: string;
    voiceTriggerButton: string;
  };
  modules: Record<
    FeatureMode,
    {
      title: string;
      shortDesc: string;
      defaultPrompt: string;
      disclaimer?: string;
    }
  >;
  humanConnectTitle: string;
  humanConnectDesc: string;
}

export const LANGUAGES: Record<LanguageCode, LanguagePack> = {
  en: {
    code: 'en',
    label: 'English',
    speechLocale: 'en-IN',
    greetingMorning: 'Good morning',
    greetingAfternoon: 'Good afternoon',
    greetingEvening: 'Good evening',
    tagline: 'Your eyes, when you need them most.',
    tabs: {
      home: 'Home',
      explore: 'Explore',
      history: 'History',
      profile: 'Profile',
    },
    assistantStates: {
      idle: 'Ready to assist',
      listening: 'Listening to your question',
      capturing: 'Capturing image',
      processing: 'Analyzing scene',
      speaking: 'Speaking response',
      waiting_followup: 'Waiting for your follow-up',
      error: 'Unable to complete request',
      offline: 'Offline — live AI unavailable',
    },
    home: {
      mainButtonTitle: 'Describe What’s Ahead',
      mainButtonHint: 'Opens camera or captures a scene and speaks what is in front of you.',
      voiceAskPlaceholder: 'Ask a question or type a voice command…',
      captureAndAsk: 'Capture & Analyze',
      askFollowUp: 'Ask Follow-up',
      stopSpeaking: 'Stop Speaking',
      quickShortcuts: 'Quick Assistance',
      recentActivity: 'Recent Activity',
      offlineNotice: 'You appear to be offline. Live AI visual analysis requires an internet connection.',
      voiceTriggerButton: 'Speak Question',
    },
    modules: {
      worldlens: {
        title: 'WorldLens',
        shortDesc: 'Describe surroundings, rooms, furniture, doors, and nearby objects.',
        defaultPrompt: 'Describe what is in front of me carefully, including nearby objects and doors.',
      },
      readanything: {
        title: 'ReadAnything',
        shortDesc: 'Scan and read documents, menus, signs, and labels aloud.',
        defaultPrompt: 'Read all visible text in this image clearly and summarize key details.',
      },
      smartshop: {
        title: 'SmartShop',
        shortDesc: 'Identify products, prices, ingredients, and expiry dates.',
        defaultPrompt: 'Identify the product, price, key ingredients, and any visible expiry date.',
      },
      currencysense: {
        title: 'CurrencySense',
        shortDesc: 'Identify banknotes and currency denominations cautiously.',
        defaultPrompt: 'Identify the currency and denomination of this banknote if clearly visible.',
        disclaimer: 'Always verify high-value cash transactions if lighting or angle is unclear.',
      },
      safepath: {
        title: 'SafePath',
        shortDesc: 'Supplementary awareness of visible stairs, doors, and obstacles.',
        defaultPrompt: 'Describe visible obstacles, stairs, doors, and pathway layout ahead.',
        disclaimer:
          'Supplementary visual aid only. Never use as a replacement for a white cane, guide dog, or mobility training.',
      },
      medassist: {
        title: 'MedAssist',
        shortDesc: 'Read medicine packaging, labels, and printed dosage text simply.',
        defaultPrompt: 'Read the medicine name, printed instructions, and expiry date on this label.',
        disclaimer:
          'Informational reading only. Never change dosage without consulting a doctor or pharmacist.',
      },
      general: {
        title: 'Visual Companion',
        shortDesc: 'Ask any open-ended visual question with follow-up memory.',
        defaultPrompt: 'What am I looking at?',
      },
    },
    humanConnectTitle: 'Human Connect',
    humanConnectDesc: 'Reach a trusted contact with explicit consent controls.',
  },
  hi: {
    code: 'hi',
    label: 'हिन्दी (Hindi)',
    speechLocale: 'hi-IN',
    greetingMorning: 'सुप्रभात',
    greetingAfternoon: 'नमस्ते',
    greetingEvening: 'शुभ संध्या',
    tagline: 'जब आपको सबसे ज़्यादा ज़रूरत हो, आपकी आँखें।',
    tabs: {
      home: 'होम',
      explore: 'एक्सप्लोर',
      history: 'इतिहास',
      profile: 'प्रोफ़ाइल',
    },
    assistantStates: {
      idle: 'सहायता के लिए तैयार',
      listening: 'आपका प्रश्न सुन रहा हूँ',
      capturing: 'फ़ोटो ली जा रही है',
      processing: 'दृश्य का विश्लेषण हो रहा है',
      speaking: 'उत्तर बोल रहा हूँ',
      waiting_followup: 'अगले प्रश्न की प्रतीक्षा में',
      error: 'अनुरोध पूरा नहीं हो सका',
      offline: 'ऑफ़लाइन — लाइव AI उपलब्ध नहीं है',
    },
    home: {
      mainButtonTitle: 'आगे क्या है बताएं',
      mainButtonHint: 'कैमरा खोलता है या फ़ोटो लेकर सामने की चीज़ों को बोलकर बताता है।',
      voiceAskPlaceholder: 'अपना प्रश्न लिखें या बोलें…',
      captureAndAsk: 'फ़ोटो लें और समझें',
      askFollowUp: 'अगला प्रश्न पूछें',
      stopSpeaking: 'बोलना रोकें',
      quickShortcuts: 'त्वरित सहायता',
      recentActivity: 'हाल की गतिविधि',
      offlineNotice: 'आप ऑफ़लाइन हैं। लाइव AI सहायता के लिए इंटरनेट आवश्यक है।',
      voiceTriggerButton: 'प्रश्न बोलें',
    },
    modules: {
      worldlens: {
        title: 'वर्ल्डलेंस (WorldLens)',
        shortDesc: 'आसपास के कमरे, फर्नीचर, दरवाज़े और वस्तुएं समझें।',
        defaultPrompt: 'मेरे सामने जो दिखाई दे रहा है उसका स्पष्ट और सावधानी से वर्णन करें।',
      },
      readanything: {
        title: 'रीडएनीथिंग (ReadAnything)',
        shortDesc: 'दस्तावेज़, मेन्यू, बोर्ड और लेबल पढ़कर सुनें।',
        defaultPrompt: 'इस फ़ोटो में लिखा हुआ सारा पाठ स्पष्ट रूप से पढ़ें।',
      },
      smartshop: {
        title: 'स्मार्टशॉप (SmartShop)',
        shortDesc: 'उत्पाद, कीमत, सामग्री और समाप्ति तिथि पहचानें।',
        defaultPrompt: 'इस उत्पाद का नाम, कीमत, सामग्री और समाप्ति तिथि बताएं।',
      },
      currencysense: {
        title: 'करेंसीसेंस (CurrencySense)',
        shortDesc: 'नोट और मुद्रा मूल्य की पहचान करें।',
        defaultPrompt: 'यह कौन सा नोट और कितने रुपये का है, यदि स्पष्ट दिख रहा हो तो बताएं।',
        disclaimer: 'रोशनी कम होने पर बड़े नोटों की दोबारा पुष्टि अवश्य करें।',
      },
      safepath: {
        title: 'सेफ़पाथ (SafePath)',
        shortDesc: 'सीढ़ियों, दरवाज़ों और बाधाओं की अतिरिक्त जानकारी।',
        defaultPrompt: 'आगे दिखने वाली बाधाओं, सीढ़ियों और दरवाज़ों के बारे में बताएं।',
        disclaimer:
          'यह केवल अतिरिक्त सहायता है। सफ़ेद छड़ी या गाइड डॉग का विकल्प नहीं है।',
      },
      medassist: {
        title: 'मेडअसिस्ट (MedAssist)',
        shortDesc: 'दवा के लेबल और लिखी हुई खुराक की जानकारी सरल भाषा में पढ़ें।',
        defaultPrompt: 'इस दवा का नाम, लिखी हुई खुराक और समाप्ति तिथि पढ़ें।',
        disclaimer: 'केवल लेबल पढ़ने के लिए। खुराक बदलने से पहले डॉक्टर या फार्मासिस्ट से सलाह लें।',
      },
      general: {
        title: 'विज़ुअल साथी',
        shortDesc: 'कोई भी दृश्य प्रश्न पूछें और आगे बात जारी रखें।',
        defaultPrompt: 'मैं क्या देख रहा हूँ?',
      },
    },
    humanConnectTitle: 'ह्यूमन कनेक्ट (Human Connect)',
    humanConnectDesc: 'पूर्ण सहमति के साथ विश्वसनीय संपर्क से सहायता लें।',
  },
};

export function getLanguagePack(code?: string): LanguagePack {
  if (code === 'hi') return LANGUAGES.hi;
  return LANGUAGES.en;
}

export function getGreetingForHour(hour: number, pack: LanguagePack): string {
  if (hour < 12) return pack.greetingMorning;
  if (hour < 17) return pack.greetingAfternoon;
  return pack.greetingEvening;
}
