# M4 — authoritative event coverage dan gap

Verifikasi: 2026-11-18T07:57:06.167Z. **LOCAL DEVELOPMENT ONLY · SYNTHETIC QA — NOT RESEARCH DATA.** main_study_enabled=false; seluruh kebijakan metodologis tetap DRAFT.

**REQUIRED BY PROTOCOL.** Kontrak event dictionary asli/future taxonomy tetap utuh. Payload M3 diperluas untuk committed M4 actions; browser tidak dapat menulis domain event langsung. Event UUID/time/sequence/actor/phase/mode/scenario/version dan chain/hash tetap ditetapkan server dalam transaksi yang sama.

| Event M4 | Kapan committed | Plan mutation / actor |
|---|---|---|
| HUMAN_EDIT | Valid manual SAVE_PLAN pada trial M4 | Revision baru / HUMAN |
| HUMAN_ACCEPT | Recommendation ID/policy key/current revision valid, human accept | Revision baru / HUMAN |
| HUMAN_REJECT | Human menolak current proposal, immutable decision | Tidak mengubah revision/hash / HUMAN |
| AI_SUGGESTION_SHOWN | UI melaporkan proposal sudah dirender, server mengautentikasi dan menerima evidence ID | Tidak mengubah plan; bukan bukti awareness |
| AI_ACTION_EXECUTED | Server tick berwenang commit shared reducer | Revision baru / AGENT; recommendation/key/epoch |
| PAUSE | Human stop atau automatic visibility/restart/policy boundary | Status/epoch, same plan hash; HUMAN atau SYSTEM sesuai sebab |
| RESUME | Human authorize, reconciled current state, bukan TAKEN_OVER | Status/epoch dan deadline unchanged / HUMAN |
| TAKEOVER | Human revokes agent, permanent sampai closure | Status/epoch, no silent overwrite / HUMAN |

TRIAL_START, FINAL_SUBMIT, TRIAL_TIMEOUT, technical/stage/assignment/rejection/conflict events M3 tetap digunakan. HUMAN final dan SYSTEM timeout dipisahkan. Final menghentikan trial scheduling dan control lease atomik; original submission/report tidak bisa diubah. verifyEventChain masih dapat replay urutan/hashes; F05 regresi tamper detection dan M4-G02 original chain lulus.

HEARTBEAT dan writer-renew menghasilkan receipt kontrol, bukan fabricated human planning action. Tidak menghitung semua clicks sebagai manual substantive actions. Activity feed berasal dari rows committed; UI tidak mengarang step sukses atau pause sebelum receipt. Proposal SHOWN merupakan client-reported rendering evidence saja; tidak menunjukkan dibaca/dipahami.

**Gap di luar M4:** OPTION_DETAILS_OPEN/CLOSE, AI_ACTIVITY_FEED_OPEN, viewport/dwell/exposure epochs, normalized active/wait/recovery time, complete behavioral telemetry, official TLX, probe opportunities/error injection/detection/correction dan independent external hash anchoring belum lengkap. Tidak ada klaim log M4 cukup untuk seluruh RQ3/HCI measurement. Hash chain dan triggers tidak kebal DBA; suffix truncation memerlukan checkpoint/anchor independen. D03/D07/D16 dan reviewer gate tetap terbuka.
