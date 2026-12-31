// معلومات البناء: تُحقن وقت البناء من scripts/build.mjs (قناة الإصدار والإصدار والالتزام والتاريخ).
declare const __APP_CHANNEL__: string;
declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;
declare const __BUILD_DATE__: string;

export const APP_CHANNEL: 'stable' | 'beta' = __APP_CHANNEL__ === 'beta' ? 'beta' : 'stable';
export const IS_BETA = APP_CHANNEL === 'beta';
export const APP_VERSION = __APP_VERSION__;
export const BUILD_COMMIT = __BUILD_COMMIT__;
export const BUILD_DATE = __BUILD_DATE__;
export const CHANNEL_LABEL = IS_BETA ? 'تجريبي (beta)' : 'ثابت (stable)';
