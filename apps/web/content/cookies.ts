import type { Translated } from './types';

const GOOGLE_LINKS = [
  'https://policies.google.com/technologies/partner-sites',
  'https://adssettings.google.com',
];

export const cookies: Translated = {
  km: {
    title: 'ខូគី',
    intro: 'ខូគីគឺជាកំណត់ចំណាំតូចៗ ដែលគេហទំព័ររក្សាទុកនៅលើទូរស័ព្ទរបស់អ្នក។ នេះជាខូគីទាំងអស់របស់ Jouy។',
    sections: [
      {
        heading: 'ខូគីដែលចាំបាច់',
        list: [
          'jouy-language៖ ចងចាំភាសារបស់អ្នក រយៈពេល 1 ឆ្នាំ។',
          'jouy-country៖ ចងចាំប្រទេសរបស់អ្នក រយៈពេល 1 ឆ្នាំ។',
          'jouy-ads៖ ចងចាំចម្លើយរបស់អ្នកអំពីពាណិជ្ជកម្ម Google រយៈពេល 6 ខែ។',
          'ទំព័រចូលគណនីប្រើខូគីផ្ទាល់ខ្លួន សម្រាប់តែការចូលគណនីប៉ុណ្ណោះ។',
        ],
      },
      {
        heading: 'ខូគីរបស់ Google តែពេលអ្នកយល់ព្រម',
        text: [
          'Jouy អាចបង្ហាញពាណិជ្ជកម្ម Google មួយ នៅលើទំព័រសាធារណៈមួយចំនួន ជាភាសាអង់គ្លេស និងចិន។ គ្មានអ្វីពី Google ត្រូវបានបើកទេ លុះត្រាតែអ្នកចុច «យល់ព្រម»។ ពេលនោះ Google និងដៃគូរបស់ពួកគេប្រើខូគី ដើម្បីរាប់ និងកំណត់ចំនួនដងដែលបង្ហាញពាណិជ្ជកម្ម ហើយឃើញអាសយដ្ឋានអ៊ីនធឺណិតរបស់អ្នក។',
          'យើងស្នើសុំតែពាណិជ្ជកម្មដែលមិនផ្អែកលើអ្វីដែលអ្នកធ្លាប់មើល។ ពាណិជ្ជកម្ម Google មិនបង្ហាញពេលអ្នកបានចូលគណនី ឬនៅជិតអាសយដ្ឋាន និងសារទេ។',
        ],
        links: [
          { label: 'របៀបដែល Google ប្រើទិន្នន័យ', url: GOOGLE_LINKS[0] },
          { label: 'ការកំណត់ពាណិជ្ជកម្មរបស់ Google', url: GOOGLE_LINKS[1] },
        ],
      },
    ],
  },
  en: {
    title: 'Cookies',
    intro:
      'Cookies are small notes a website keeps on your phone. These are all the ones Jouy uses.',
    sections: [
      {
        heading: 'Cookies we need',
        list: [
          'jouy-language: remembers your language for 1 year.',
          'jouy-country: remembers your country for 1 year.',
          'jouy-ads: remembers your answer about Google ads for 6 months.',
          'The sign-in page uses its own cookies, only to sign you in.',
        ],
      },
      {
        heading: 'Google cookies, only if you say yes',
        text: [
          'Jouy may show one Google ad on some public pages in English and Chinese. Nothing from Google is loaded unless you press "Yes, allow". Google and its partners then use cookies to count ads and limit how often you see them, and they see your internet address.',
          "We ask only for ads that aren't based on what you looked at before. Google ads never appear while you are signed in, or near addresses and messages.",
        ],
        links: [
          { label: 'How Google uses data', url: GOOGLE_LINKS[0] },
          { label: "Google's ad settings", url: GOOGLE_LINKS[1] },
        ],
      },
    ],
  },
  zh: {
    title: 'Cookie',
    intro: 'Cookie 是网站保存在您手机上的小记录。以下是 Jouy 使用的全部 Cookie。',
    sections: [
      {
        heading: '必需的 Cookie',
        list: [
          'jouy-language：记住您的语言，保存 1 年。',
          'jouy-country：记住您的国家，保存 1 年。',
          'jouy-ads：记住您对 Google 广告的选择，保存 6 个月。',
          '登录页面使用自己的 Cookie，仅用于登录。',
        ],
      },
      {
        heading: 'Google 的 Cookie：仅在您同意后使用',
        text: [
          'Jouy 可能会在部分英文和中文公开页面上显示一条 Google 广告。除非您点击“同意”，否则不会加载任何 Google 内容。同意后，Google 及其合作伙伴会使用 Cookie 统计广告并限制展示次数，也能看到您的网络地址。',
          '我们只请求不基于您浏览记录的广告。登录后，以及在地址和消息附近，都不会显示 Google 广告。',
        ],
        links: [
          { label: 'Google 如何使用数据', url: GOOGLE_LINKS[0] },
          { label: 'Google 广告设置', url: GOOGLE_LINKS[1] },
        ],
      },
    ],
  },
};
