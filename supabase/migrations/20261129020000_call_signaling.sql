-- Βιντεοκλήση (WebRTC): η «χειραψία» (offer/answer/ICE) περνά από private Broadcast κανάλι `call:<conversationId>`,
-- ΜΟΝΟ για τα μέλη της συνομιλίας (= μόνο μετά από match). Το ίδιο το βίντεο πηγαίνει απευθείας από συσκευή
-- σε συσκευή (peer-to-peer): δεν περνά και δεν αποθηκεύεται πουθενά.
create policy "call: members receive" on realtime.messages for select to authenticated
using (
  realtime.messages.extension in ('broadcast', 'presence')
  and (select realtime.topic()) like 'call:%'
  and public.is_conversation_member_text(substring((select realtime.topic()) from 6))
);
create policy "call: members send" on realtime.messages for insert to authenticated
with check (
  realtime.messages.extension in ('broadcast', 'presence')
  and (select realtime.topic()) like 'call:%'
  and public.is_conversation_member_text(substring((select realtime.topic()) from 6))
);
