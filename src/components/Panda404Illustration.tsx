export function Panda404Illustration() {
  return (
    <svg
      viewBox="0 0 320 340"
      width="320"
      height="340"
      role="img"
      aria-label="Maskot panda SIAMU berdiri sambil menggaruk kepala dengan ekspresi bingung"
      fill="none"
      className="relative z-10 h-[clamp(200px,36vw,330px)] w-auto max-w-[78vw] overflow-visible drop-shadow-[0_14px_26px_rgba(0,45,26,0.14)]"
    >
      <defs>
        <linearGradient id="pandaBodyShade" x1="160" y1="145" x2="160" y2="292" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="78%" stopColor="#F5F9F6" />
          <stop offset="100%" stopColor="#E4EFE8" />
        </linearGradient>
        <linearGradient id="pandaHeadShade" x1="160" y1="44" x2="160" y2="188" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="85%" stopColor="#F9FCFA" />
          <stop offset="100%" stopColor="#ECF4EF" />
        </linearGradient>
        <linearGradient id="mintLeafLeft" x1="72" y1="158" x2="152" y2="215" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0A0" />
          <stop offset="100%" stopColor="#05C073" />
        </linearGradient>
        <linearGradient id="mintLeafRight" x1="248" y1="158" x2="168" y2="215" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0A0" />
          <stop offset="100%" stopColor="#05C073" />
        </linearGradient>
        <linearGradient id="furDark" x1="160" y1="30" x2="160" y2="310" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#383838" />
          <stop offset="100%" stopColor="#262626" />
        </linearGradient>
      </defs>

      {/* Ground Contact Shadow */}
      <ellipse cx="160" cy="316" rx="84" ry="13" fill="#003820" fillOpacity="0.14" />

      {/* Stubby Panda Legs */}
      <g>
        {/* Left Leg */}
        <path
          d="M111 264C106 286 105 304 114 311C123 317 143 316 147 306C151 296 149 276 147 264H111Z"
          fill="url(#furDark)"
        />
        <ellipse cx="127" cy="306" rx="13" ry="6" fill="#464646" />
        {/* Right Leg */}
        <path
          d="M173 264C171 276 169 296 173 306C177 316 197 317 206 311C215 304 214 286 209 264H173Z"
          fill="url(#furDark)"
        />
        <ellipse cx="193" cy="306" rx="13" ry="6" fill="#464646" />
      </g>

      {/* Left Arm (hanging slightly outward in puzzled posture) */}
      <path
        d="M99 194C77 208 66 236 74 257C80 272 98 273 107 259C114 248 117 228 119 212L99 194Z"
        fill="url(#furDark)"
      />
      <circle cx="84" cy="256" r="5" fill="#484848" />
      <circle cx="94" cy="260" r="4.5" fill="#484848" />

      {/* Chubby Panda Belly / Torso */}
      <path
        d="M95 196C92 238 101 285 160 285C219 285 228 238 225 196C223 175 204 166 160 166C116 166 97 175 95 196Z"
        fill="url(#pandaBodyShade)"
        stroke="#D4E2DA"
        strokeWidth="2"
      />
      {/* Dark Panda Shoulder Saddle Band */}
      <path
        d="M97 188C115 205 205 205 223 188C221 174 202 166 160 166C118 166 99 174 97 188Z"
        fill="url(#furDark)"
      />

      {/* Right Arm Raised Up Scratching Side of Head (signature 404 confused pose) */}
      <path
        d="M214 198C242 186 263 156 261 122C259 95 243 74 221 67C208 63 197 73 200 86C203 97 217 100 227 109C235 117 234 142 216 162L214 198Z"
        fill="url(#furDark)"
      />

      {/* Panda Ears (Left ear normal, Right ear slightly nudged by scratching paw) */}
      <circle cx="96" cy="70" r="26" fill="url(#furDark)" />
      <circle cx="96" cy="70" r="11" fill="#454545" />
      <circle cx="222" cy="70" r="26" fill="url(#furDark)" />
      <circle cx="222" cy="70" r="11" fill="#454545" />

      {/* Round Fluffy Panda Head */}
      <path
        d="M78 134C78 82 110 50 160 50C210 50 242 82 242 134C242 172 212 194 160 194C108 194 78 172 78 134Z"
        fill="url(#pandaHeadShade)"
        stroke="#D4E2DA"
        strokeWidth="2"
      />

      {/* Scratching Paw Fingers Resting Right On Top-Right of Head */}
      <g>
        <path
          d="M206 58C217 53 234 61 236 74C238 85 225 94 211 91C198 88 193 64 206 58Z"
          fill="url(#furDark)"
        />
        {/* Cute Paw Toe Details */}
        <circle cx="206" cy="71" r="4" fill="#4C4C4C" />
        <circle cx="215" cy="66" r="4" fill="#4C4C4C" />
        <circle cx="223" cy="71" r="4" fill="#4C4C4C" />
      </g>

      {/* Twin Signature SIAMU Mint Leaves Wrapping Neck Collar */}
      <g>
        {/* Left Mint Leaf */}
        <path
          d="M77 156C78 196 112 222 158 214C144 185 114 164 77 156Z"
          fill="url(#mintLeafLeft)"
          stroke="#04A663"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M93 171C112 184 131 196 151 208"
          stroke="#03985A"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Right Mint Leaf */}
        <path
          d="M243 156C242 196 208 222 162 214C176 185 206 164 243 156Z"
          fill="url(#mintLeafRight)"
          stroke="#04A663"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M227 171C208 184 189 196 169 208"
          stroke="#03985A"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Center Leaf Knot */}
        <ellipse cx="160" cy="212" rx="14" ry="7" fill="#05C073" />
      </g>

      {/* Subtle Soft Cheek Blushes */}
      <ellipse cx="106" cy="148" rx="10" ry="5.5" fill="#00E38A" fillOpacity="0.22" />
      <ellipse cx="214" cy="148" rx="10" ry="5.5" fill="#00E38A" fillOpacity="0.22" />

      {/* Left Eye Patch + Expressive Puzzled Eye (matching SIAMU logo eyes) */}
      <g transform="rotate(-12 126 122)">
        <ellipse cx="126" cy="122" rx="22" ry="25" fill="#313131" />
        <ellipse cx="128" cy="121" rx="12.8" ry="15.5" fill="#FFFFFF" />
        {/* Pupil looking slightly up-right in confusion */}
        <ellipse cx="131" cy="118.5" rx="6.6" ry="8.4" fill="#262626" />
        <circle cx="128.5" cy="114.5" r="3" fill="#FFFFFF" />
      </g>

      {/* Right Eye Patch + Expressive Puzzled Eye */}
      <g transform="rotate(12 194 122)">
        <ellipse cx="194" cy="122" rx="22" ry="25" fill="#313131" />
        <ellipse cx="192" cy="121" rx="12.8" ry="15.5" fill="#FFFFFF" />
        <ellipse cx="195" cy="118.5" rx="6.6" ry="8.4" fill="#262626" />
        <circle cx="192.5" cy="114.5" r="3" fill="#FFFFFF" />
      </g>

      {/* Cute Worried / Puzzled Eyebrows */}
      <path
        d="M113 94C121 89 131 89 138 92"
        stroke="#313131"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M182 92C189 89 199 89 207 94"
        stroke="#313131"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Rounded Panda Nose */}
      <path
        d="M150.5 140C150.5 137.2 154.2 135.6 160 135.6C165.8 135.6 169.5 137.2 169.5 140C169.5 143.8 164.4 148.2 160 148.2C155.6 148.2 150.5 143.8 150.5 140Z"
        fill="#313131"
      />

      {/* Adorable Puzzled Open Mouth (echoing the reference character's "uh-oh" expression) */}
      <path
        d="M148 161C151.5 154.5 168.5 154.5 172 161C173.5 163.8 171 167 167 166.5C162 165.8 158 165.8 153 166.5C149 167 146.5 163.8 148 161Z"
        fill="#313131"
      />
      <path
        d="M153.5 162.8C156.5 160.2 163.5 160.2 166.5 162.8C164.2 164.6 155.8 164.6 153.5 162.8Z"
        fill="#F48A8A"
      />

      {/* Subtle Floating Question Accent near Scratching Paw */}
      <g opacity="0.9">
        <text
          x="252"
          y="64"
          fill="#000000"
          fontFamily="Titillium Web, sans-serif"
          fontWeight="700"
          fontSize="30"
          transform="rotate(14 252 64)"
        >
          ?
        </text>
      </g>
    </svg>
  );
}
