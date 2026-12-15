# Widget Android do Hábitos

App pequeno só para o widget da tela inicial. Mostra os hábitos de hoje, quantos já foram feitos e deixa marcar com um toque.

- Hábito simples (contagem de até 12, como "1 vez" ou "8 copos"): tocar soma 1. Tocar de novo num hábito de 1 vez já feito desfaz.
- Humor, peso, diário e hábitos em minutos, km etc.: tocar abre o hábito no site.
- Tocar em "Hoje" abre o site. O botão de setinha atualiza. Ele também se atualiza sozinho a cada 30 minutos e logo depois da meia-noite.

Os dados vêm do mesmo banco do site (Supabase), com a mesma conta. As regras de "vale hoje" e "está feito" são uma cópia de `js/logic.js` em `Rules.java`: se mudar uma, mude a outra.

## Instalar

1. No celular Android, abra a página [Widget Android](https://github.com/dudal98/habitos/releases/tag/widget-android) e baixe `habitos-widget.apk`.
2. Abra o arquivo baixado. Se o Android pedir, permita instalar apps desta fonte.
3. Abra "Hábitos widget" e entre com o e-mail e a senha do site.
4. Segure num espaço vazio da tela inicial, toque em Widgets e arraste "Hábitos widget".

O APK é gerado pelo GitHub Actions (`.github/workflows/android-widget.yml`) a cada mudança nesta pasta. Na branch principal ele vai para a página de downloads; nas outras, fica nos artefatos da execução.

## Atualizar sem desinstalar (opcional)

Sem chave fixa, cada APK novo sai com uma assinatura diferente, e o Android pede para desinstalar o antigo antes. Para evitar isso, crie uma chave uma vez e guarde nos segredos do repositório:

```sh
keytool -genkeypair -keystore habitos.keystore -alias habitos -keyalg RSA -validity 10000
base64 -w0 habitos.keystore
```

Em Settings > Secrets and variables > Actions, crie `ANDROID_KEYSTORE_BASE64` (o texto do base64) e `ANDROID_KEYSTORE_PASSWORD` (a senha). Não coloque o arquivo da chave no repositório.

## Compilar no computador

Com o Android Studio (ou o SDK do Android e o Gradle 8.9+): `gradle assembleRelease` nesta pasta.
