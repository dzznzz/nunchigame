// 병아리 마스코트와 컬러 아이콘 (SVG <symbol> 모음)
export const SPRITES = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <radialGradient id="gBody" cx="42%" cy="30%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".62" stop-color="#FBFAFF"/><stop offset="1" stop-color="#E3DCFA"/></radialGradient>
    <radialGradient id="gWing" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCD3F8"/></radialGradient>
    <radialGradient id="gCheek" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FF9DB5" stop-opacity=".9"/><stop offset="1" stop-color="#FF9DB5" stop-opacity="0"/></radialGradient>
    <linearGradient id="gBeak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC24D"/><stop offset="1" stop-color="#FF9414"/></linearGradient>
    <linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE68A"/><stop offset=".55" stop-color="#FFC531"/><stop offset="1" stop-color="#F29A0C"/></linearGradient>
    <linearGradient id="gGoldDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2A516"/><stop offset="1" stop-color="#C87406"/></linearGradient>
    <linearGradient id="gPurple" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A08CFF"/><stop offset="1" stop-color="#5B3FF2"/></linearGradient>
    <linearGradient id="gPurpleLight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D3C9FF"/><stop offset="1" stop-color="#9C88FF"/></linearGradient>
    <linearGradient id="gBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8FB2FF"/><stop offset="1" stop-color="#4C6FF5"/></linearGradient>
    <linearGradient id="gFire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB13B"/><stop offset="1" stop-color="#F0442C"/></linearGradient>
    <linearGradient id="gFireIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF4B0"/><stop offset="1" stop-color="#FFC531"/></linearGradient>
    <linearGradient id="gBulb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1A6"/><stop offset="1" stop-color="#FFC531"/></linearGradient>
    <linearGradient id="gRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8A8F"/><stop offset="1" stop-color="#EF4E58"/></linearGradient>
    <linearGradient id="gMint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7EF0C4"/><stop offset="1" stop-color="#14B07A"/></linearGradient>

    <!-- 병아리 몸 (날개 제외) -->
    <symbol id="chickBase" viewBox="0 0 140 130">
      <ellipse cx="70" cy="122" rx="40" ry="5" fill="#5B3FF2" opacity=".12"/>
      <g fill="url(#gBeak)"><ellipse cx="56" cy="118" rx="9" ry="4.5"/><ellipse cx="84" cy="118" rx="9" ry="4.5"/></g>
      <path d="M70 18c-4-9 1-16 7-15-1 4 0 7 3 9 2-5 8-6 11-3-5 2-8 6-9 11" fill="url(#gWing)" stroke="#D9D0F6" stroke-width="2" stroke-linejoin="round"/>
      <path d="M70 18c27 0 52 22 52 52 0 27-22 46-52 46S18 97 18 70c0-30 25-52 52-52z" fill="url(#gBody)" stroke="#D9D0F6" stroke-width="2"/>
      <ellipse cx="54" cy="40" rx="14" ry="8" fill="#fff" opacity=".9" transform="rotate(-25 54 40)"/>
      <ellipse cx="70" cy="92" rx="26" ry="16" fill="#fff" opacity=".55"/>
      <ellipse cx="38" cy="76" rx="11" ry="7" fill="url(#gCheek)"/>
      <ellipse cx="102" cy="76" rx="11" ry="7" fill="url(#gCheek)"/>
      <g fill="#1F1A3D"><ellipse cx="52" cy="62" rx="6" ry="7"/><ellipse cx="88" cy="62" rx="6" ry="7"/></g>
      <g fill="#fff"><circle cx="54.2" cy="59.2" r="2.4"/><circle cx="90.2" cy="59.2" r="2.4"/><circle cx="50.5" cy="65" r="1"/><circle cx="86.5" cy="65" r="1"/></g>
      <path d="M60 70q10-7 20 0l-7 6q-3 2-6 0z" fill="url(#gBeak)"/>
      <path d="M64 76q6 6 12 0" fill="#F08A12"/>
    </symbol>
    <symbol id="chick" viewBox="0 0 140 130">
      <use href="#chickBase"/>
      <path d="M20 66c-11 2-15 16-6 24 4-3 8-9 9-15" fill="url(#gWing)" stroke="#D9D0F6" stroke-width="2" stroke-linejoin="round"/>
      <path d="M120 66c11 2 15 16 6 24-4-3-8-9-9-15" fill="url(#gWing)" stroke="#D9D0F6" stroke-width="2" stroke-linejoin="round"/>
    </symbol>
    <symbol id="chickThink" viewBox="0 0 140 130">
      <use href="#chickBase"/>
      <path d="M20 66c-11 2-15 16-6 24 4-3 8-9 9-15" fill="url(#gWing)" stroke="#D9D0F6" stroke-width="2" stroke-linejoin="round"/>
      <path d="M112 74c4 10-6 22-22 18-6-1-7-7-2-9 7-2 14-4 18-11 2-2 5-1 6 2z" fill="url(#gWing)" stroke="#D9D0F6" stroke-width="2" stroke-linejoin="round"/>
    </symbol>

    <!-- 컬러 아이콘 (32x32) -->
    <symbol id="i-trophy" viewBox="0 0 32 32">
      <path d="M8 6H4.5a1.5 1.5 0 0 0-1.5 1.7C3.5 12 6 15 9.5 15.5M24 6h3.5A1.5 1.5 0 0 1 29 7.7C28.5 12 26 15 22.5 15.5" fill="none" stroke="url(#gGoldDark)" stroke-width="2.4"/>
      <path d="M7.5 4h17v7a8.5 8.5 0 0 1-17 0z" fill="url(#gGold)"/>
      <path d="M10 6h3v6c0 1.5.6 2.8 1.6 3.6C11.8 15 10 13 10 10.5z" fill="#fff" opacity=".45"/>
      <rect x="14" y="18.5" width="4" height="4" fill="url(#gGoldDark)"/>
      <rect x="9.5" y="22" width="13" height="4" rx="1.5" fill="url(#gGold)"/>
      <rect x="8" y="25.5" width="16" height="3.5" rx="1.5" fill="url(#gGoldDark)"/>
      <path d="M16 7.2l1.3 2.6 2.8.4-2 2 .5 2.8-2.6-1.4-2.6 1.4.5-2.8-2-2 2.8-.4z" fill="#fff" opacity=".9"/>
    </symbol>
    <symbol id="i-star" viewBox="0 0 32 32">
      <path d="M16 3.5l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L16 22.6l-7.4 3.9L10 18.2l-6-5.9 8.3-1.2z" fill="url(#gGold)" stroke="#F2A516" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M16 7.5l2.2 4.6c-2.6.3-4.6 1.4-6 3.2l-2-2 5-.7z" fill="#fff" opacity=".5"/>
    </symbol>
    <symbol id="i-chart" viewBox="0 0 32 32">
      <rect x="4" y="16" width="6.5" height="12" rx="2" fill="url(#gPurpleLight)"/>
      <rect x="12.75" y="9" width="6.5" height="19" rx="2" fill="url(#gBlue)"/>
      <rect x="21.5" y="4" width="6.5" height="24" rx="2" fill="url(#gPurple)"/>
      <rect x="13.8" y="10.5" width="1.6" height="6" rx=".8" fill="#fff" opacity=".5"/><rect x="22.6" y="5.5" width="1.6" height="7" rx=".8" fill="#fff" opacity=".5"/>
    </symbol>
    <symbol id="i-cal" viewBox="0 0 32 32">
      <rect x="3.5" y="5.5" width="25" height="23" rx="5" fill="#fff" stroke="#D5CCF8" stroke-width="1.2"/>
      <path d="M3.5 10.5a5 5 0 0 1 5-5h15a5 5 0 0 1 5 5V13h-25z" fill="url(#gPurple)"/>
      <rect x="9" y="2.5" width="3" height="6" rx="1.5" fill="#3E2BC0"/><rect x="20" y="2.5" width="3" height="6" rx="1.5" fill="#3E2BC0"/>
    </symbol>
    <symbol id="i-cal-mini" viewBox="0 0 32 32">
      <use href="#i-cal"/>
      <g fill="#B9ADFA"><circle cx="10" cy="18" r="1.6"/><circle cx="16" cy="18" r="1.6"/><circle cx="22" cy="18" r="1.6"/><circle cx="10" cy="23.5" r="1.6"/><circle cx="16" cy="23.5" r="1.6"/></g>
      <circle cx="22" cy="23.5" r="2.4" fill="url(#gRed)"/>
    </symbol>
    <symbol id="i-bulb" viewBox="0 0 32 32">
      <g stroke="#FFC531" stroke-width="2" stroke-linecap="round"><path d="M16 1.5v2.5M4.5 6l1.8 1.8M27.5 6l-1.8 1.8M2 15h2.5M27.5 15H30"/></g>
      <path d="M16 6a8.5 8.5 0 0 0-5 15.4c.8.6 1.2 1.5 1.2 2.4v.7h7.6v-.7c0-.9.4-1.8 1.2-2.4A8.5 8.5 0 0 0 16 6z" fill="url(#gBulb)"/>
      <ellipse cx="13" cy="11.5" rx="2.2" ry="3.2" fill="#fff" opacity=".7" transform="rotate(30 13 11.5)"/>
      <rect x="12" y="24.5" width="8" height="3" rx="1" fill="#A9A3C8"/><rect x="13" y="27.5" width="6" height="2.5" rx="1.2" fill="#8A84AE"/>
    </symbol>
    <symbol id="i-users" viewBox="0 0 32 32">
      <circle cx="22" cy="10" r="4.5" fill="url(#gPurpleLight)"/><path d="M14.5 26c.5-5 3.6-8 7.5-8s7 3 7.5 8z" fill="url(#gPurpleLight)"/>
      <circle cx="12" cy="11" r="5.5" fill="url(#gPurple)"/><path d="M2.5 28c.6-6.3 4.4-9.5 9.5-9.5s8.9 3.2 9.5 9.5z" fill="url(#gPurple)"/>
      <ellipse cx="10" cy="9" rx="1.8" ry="1.2" fill="#fff" opacity=".5"/>
    </symbol>
    <symbol id="i-fire" viewBox="0 0 32 32">
      <path d="M16 2c1.5 5 8.5 7.5 8.5 16.5a8.5 8.5 0 0 1-17 0c0-4 2-6.7 3.8-8.2.1 2.7 1.3 4.2 2.7 4.7C13.4 9.8 13.6 5.6 16 2z" fill="url(#gFire)"/>
      <path d="M16.3 15c.8 2.8 4.2 4 4.2 8a4.5 4.5 0 0 1-9 0c0-2.2 1.2-3.5 2.2-4.2.2 1.4.9 2.2 1.6 2.4-.4-2.5.2-4.4 1-6.2z" fill="url(#gFireIn)"/>
    </symbol>
    <symbol id="i-coin" viewBox="0 0 32 32">
      <circle cx="16" cy="17" r="13" fill="#E08A06"/>
      <circle cx="16" cy="15.5" r="13" fill="url(#gGold)"/>
      <circle cx="16" cy="15.5" r="9.5" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/>
      <path d="M13 10h4.2a3.6 3.6 0 0 1 0 7.2H15.5V21H13zm2.5 2.2v2.8h1.6a1.4 1.4 0 0 0 0-2.8z" fill="#fff"/>
    </symbol>
    <symbol id="i-bell" viewBox="0 0 32 32">
      <path d="M16 3.5a2 2 0 0 1 2 2v.6a8 8 0 0 1 6 7.7v5.4l2.4 3.3a1 1 0 0 1-.8 1.6H6.4a1 1 0 0 1-.8-1.6L8 19.2v-5.4a8 8 0 0 1 6-7.7v-.6a2 2 0 0 1 2-2z" fill="url(#gPurple)"/>
      <path d="M12.5 25.5h7a3.5 3.5 0 0 1-7 0z" fill="url(#gGold)"/>
      <ellipse cx="12" cy="12" rx="1.6" ry="3" fill="#fff" opacity=".45" transform="rotate(20 12 12)"/>
    </symbol>
    <symbol id="i-gift" viewBox="0 0 32 32">
      <rect x="4" y="13" width="24" height="16" rx="3" fill="url(#gPurple)"/>
      <rect x="2.5" y="9" width="27" height="6" rx="2.5" fill="url(#gPurpleLight)"/>
      <rect x="14" y="9" width="4" height="20" fill="url(#gGold)"/>
      <path d="M16 9c-2-5-9-6-8.5-2 .4 2.6 5 2.4 8.5 2zm0 0c2-5 9-6 8.5-2-.4 2.6-5 2.4-8.5 2z" fill="url(#gGold)" stroke="#E79A0C" stroke-width="1"/>
    </symbol>
    <symbol id="i-clock" viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="13" fill="url(#gPurple)"/><circle cx="16" cy="16" r="10" fill="#fff"/>
      <path d="M16 10v6.5l4 2.5" stroke="#5B3FF2" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    </symbol>
    <symbol id="i-crown" viewBox="0 0 32 32">
      <path d="M4 11l6 5 6-10 6 10 6-5-2.5 14h-19z" fill="url(#gGold)" stroke="#E79A0C" stroke-width="1.2" stroke-linejoin="round"/>
      <rect x="6" y="24" width="20" height="4" rx="1.6" fill="url(#gGoldDark)"/>
      <circle cx="16" cy="18" r="2.2" fill="#FF7AA2"/><circle cx="4" cy="10" r="2" fill="url(#gGold)"/><circle cx="28" cy="10" r="2" fill="url(#gGold)"/><circle cx="16" cy="5" r="2" fill="url(#gGold)"/>
    </symbol>
    <symbol id="i-heart" viewBox="0 0 32 32">
      <path d="M16 27S4 20 4 11.5A6.5 6.5 0 0 1 16 8a6.5 6.5 0 0 1 12 3.5C28 20 16 27 16 27z" fill="url(#gRed)"/>
      <ellipse cx="10" cy="11" rx="2" ry="3" fill="#fff" opacity=".5" transform="rotate(-30 10 11)"/>
    </symbol>
    <symbol id="i-sprout" viewBox="0 0 32 32">
      <path d="M16 28V16" stroke="#14B07A" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M16 17C16 10 11 6 4 6c0 7 5 11 12 11z" fill="url(#gMint)"/><path d="M16 15c0-6 4-9 11-9 0 6-4 9-11 9z" fill="url(#gMint)"/>
    </symbol>
    <symbol id="i-spark" viewBox="0 0 20 20"><path d="M10 0c1 5.5 4.5 9 10 10-5.5 1-9 4.5-10 10-1-5.5-4.5-9-10-10 5.5-1 9-4.5 10-10z" fill="currentColor"/></symbol>
    <symbol id="i-chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
    <symbol id="i-back" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  </defs>
</svg>`;
