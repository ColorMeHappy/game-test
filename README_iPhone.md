# BioCore Defense - iPhone PWA build

## Как запустить на iPhone

1. Загрузите всю папку на HTTPS-хостинг: GitHub Pages, Netlify, Vercel или любой сервер.
2. Откройте ссылку в Safari на iPhone.
3. Нажмите кнопку Share.
4. Выберите Add to Home Screen.
5. Запускайте игру с главного экрана как обычное приложение.

## Важно

- Service Worker и offline-cache работают только через HTTPS или localhost.
- Если открыть index.html напрямую из приложения Files, игра может запуститься, но установка как PWA и офлайн-кэш могут не работать.
- Для теста с компьютера можно запустить локальный сервер:

```bash
python -m http.server 8000
```

Потом открыть на iPhone адрес вида:

```text
http://IP_КОМПЬЮТЕРА:8000
```

Компьютер и iPhone должны быть в одной Wi-Fi сети.
