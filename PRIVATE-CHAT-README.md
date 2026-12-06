# Private Chat + Dark Theme

1. Publish `firestore.txt` to Firestore Rules before testing private chat.
2. Users can open private chat from Chat directory, Home or Community.
3. Every participant is notified in the UI that Founder may review conversations for community safety. This is **not end-to-end encrypted**.
4. Founder moderation is read-only; other users cannot read private rooms.
5. Messages are text-only in this release; avatars, frame, gradient nametag, display name and role badge reuse the existing public profile data.
6. Private chats are not yet integrated into the main inbox with unread counters or archive.
7. Test Firestore rules in Firebase Emulator with two members, a third member and founder before production.
8. Dark-mode styles now use the original Alya CSS theme variables for inbox, navigation and tabs.