export function PandaPeekHead({ delayMs = 440 }: { delayMs?: number }) {
  return (
    <div
      aria-hidden="true"
      className="lp-panda-peek pointer-events-none absolute -top-[64px] left-[44%] z-0 w-[124px] -translate-x-1/2 transition-transform duration-200 ease-out group-hover:-translate-y-1 motion-reduce:transform-none motion-reduce:transition-none sm:-top-[70px] sm:w-[138px]"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <svg
        viewBox="0 0 144 90"
        width="144"
        height="90"
        fill="none"
        className="block h-auto w-full overflow-visible"
      >
        {/* Left & Right Round Ears (exact #313131 from SIAMU logo) */}
        <circle cx="34" cy="22" r="16.5" fill="#313131" />
        <circle cx="110" cy="22" r="16.5" fill="#313131" />

        {/* Mint Leaf Collar accents peeking on both cheeks */}
        <path
          d="M16 86C14 62 25 50 41 58C48 62 52 74 51 86H16Z"
          fill="#00E38A"
          stroke="#05C073"
          strokeWidth="1.5"
        />
        <path
          d="M128 86C130 62 119 50 103 58C96 62 92 74 93 86H128Z"
          fill="#00E38A"
          stroke="#05C073"
          strokeWidth="1.5"
        />

        {/* Panda Head Dome (extends smoothly down behind card border) */}
        <path
          d="M25 88C24 46 43 16 72 16C101 16 120 46 119 88H25Z"
          fill="#FFFFFF"
          stroke="#DCE3DD"
          strokeWidth="1.5"
        />

        {/* Mint Leaf Tips hugging lower cheeks like logo */}
        <path
          d="M22 65C35 70 45 77 50 86H23C22 79 22 72 22 65Z"
          fill="#05C073"
        />
        <path
          d="M122 65C109 70 99 77 94 86H121C122 79 122 72 122 65Z"
          fill="#05C073"
        />

        {/* Left Eye Patch & Eye */}
        <g transform="rotate(-11 51 47)">
          <ellipse cx="51" cy="47" rx="14" ry="16" fill="#313131" />
          <ellipse cx="52" cy="47" rx="8.2" ry="10.2" fill="#FFFFFF" />
          <ellipse cx="52.6" cy="47.5" rx="4.4" ry="5.8" fill="#313131" />
          <circle cx="50.8" cy="44.6" r="2.1" fill="#FFFFFF" />
        </g>

        {/* Right Eye Patch & Eye */}
        <g transform="rotate(11 93 47)">
          <ellipse cx="93" cy="47" rx="14" ry="16" fill="#313131" />
          <ellipse cx="92" cy="47" rx="8.2" ry="10.2" fill="#FFFFFF" />
          <ellipse cx="91.4" cy="47.5" rx="4.4" ry="5.8" fill="#313131" />
          <circle cx="89.8" cy="44.6" r="2.1" fill="#FFFFFF" />
        </g>

        {/* Cute Rounded Triangle Nose */}
        <path
          d="M66.2 56.2C66.2 54.5 68.4 53.6 72 53.6C75.6 53.6 77.8 54.5 77.8 56.2C77.8 58.4 74.6 61.2 72 61.2C69.4 61.2 66.2 58.4 66.2 56.2Z"
          fill="#313131"
        />

        {/* Friendly Panda Smile clearly visible above card edge */}
        <path
          d="M72 60.6V63.6M61.5 62.8C63.6 66.8 69.5 67.1 72 63.6C74.5 67.1 80.4 66.8 82.5 62.8"
          stroke="#313131"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function PandaGrippingPaws({ delayMs = 460 }: { delayMs?: number }) {
  return (
    <div
      aria-hidden="true"
      className="lp-reveal pointer-events-none absolute -top-[9px] left-[44%] z-20 w-[124px] -translate-x-1/2 sm:-top-[10px] sm:w-[138px]"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <svg
        viewBox="0 0 144 26"
        width="144"
        height="26"
        fill="none"
        className="block h-auto w-full"
      >
        {/* Soft contact shadows resting on top edge of card */}
        <ellipse cx="29" cy="17.5" rx="14.5" ry="5.5" fill="rgba(0,0,0,0.11)" />
        <ellipse cx="115" cy="17.5" rx="14.5" ry="5.5" fill="rgba(0,0,0,0.11)" />

        {/* Left Chubby Gripping Paw */}
        <g>
          <rect
            x="15"
            y="2.5"
            width="28"
            height="17.5"
            rx="8.75"
            fill="#313131"
          />
          <circle cx="22.5" cy="15.2" r="2.1" fill="#4A4A4A" />
          <circle cx="29" cy="16" r="2.2" fill="#4A4A4A" />
          <circle cx="35.5" cy="15.2" r="2.1" fill="#4A4A4A" />
        </g>

        {/* Right Chubby Gripping Paw */}
        <g>
          <rect
            x="101"
            y="2.5"
            width="28"
            height="17.5"
            rx="8.75"
            fill="#313131"
          />
          <circle cx="108.5" cy="15.2" r="2.1" fill="#4A4A4A" />
          <circle cx="115" cy="16" r="2.2" fill="#4A4A4A" />
          <circle cx="121.5" cy="15.2" r="2.1" fill="#4A4A4A" />
        </g>
      </svg>
    </div>
  );
}
