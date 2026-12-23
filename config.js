// 공유 링크를 두는 Firebase 웹 앱 설정값 (Firebase 콘솔 > 프로젝트 설정 > 내 앱). 공개돼도 되는 값입니다.
// null 이면 링크 공유만 꺼지고 나머지는 그대로 움직입니다.
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCQZ3j0n0ktYn4pEddujGaei0YnOKvv5NQ",
  authDomain: "fb-login-test-c4c81.firebaseapp.com",
  projectId: "fb-login-test-c4c81",
  storageBucket: "fb-login-test-c4c81.firebasestorage.app",
  messagingSenderId: "1075480299938",
  appId: "1:1075480299938:web:93ba8defec7e22406a0afb",
};
// 공유 링크를 만들 수 있는 계정 ID (Firebase 콘솔 > Authentication > 사용자 UID). firestore.rules 의 값과 같아야 합니다.
export const ADMIN_UID = "";
