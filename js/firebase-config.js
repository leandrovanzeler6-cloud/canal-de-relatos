// ============================================================
//  CONFIGURAÇÃO DO FIREBASE
//  Cole abaixo os valores do seu app Web (Firebase Console >
//  Configurações do projeto > Seus apps > Configuração do SDK).
//  Estes valores NÃO são segredos: quem protege os dados são as
//  Regras de Segurança do Firestore (arquivo firestore.rules).
// ============================================================
export const firebaseConfig = {
  apiKey: "AIzaSyCwk7pSEh8Umx0lXhi7CZptQm9KDeml5OQ",
  authDomain: "canal-de-relatos-56352.firebaseapp.com",
  projectId: "canal-de-relatos-56352",
  storageBucket: "canal-de-relatos-56352.firebasestorage.app",
  messagingSenderId: "955967947945",
  appId: "1:955967947945:web:4c10917cbaebabd4abd5b8"
};

export const configurado = !String(firebaseConfig.apiKey).startsWith("COLE");