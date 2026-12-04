import React from "react";

/** The paper bird that rides the wave: a flat cut-paper doll, with a
 *  second tone for the sides turned from the light. */
export const PaperBird: React.FC = () => (
  <svg className="breathe-bird" viewBox="0 0 96 96" aria-hidden="true">
    <path d="M4 64 78 13 85 23 11 74Z" fill="#e3d8c0" />
    <path d="M4 64 45 35.8 52 45.8 11 74 9 69Z" fill="#f4ebd8" />
    <path d="M36 42C32 54 32 68 37 80 43 70 46 59 45 48Z" fill="#d6cab0" />
    <path d="M38 40C55 50 64 69 60 94 47 80 37 62 36 45Z" fill="#fbf5e7" />
    <circle cx="36" cy="32" r="11" fill="#fbf5e7" />
    <path d="M36 21a11 11 0 0 1 0 22 14 14 0 0 0 0-22" fill="#e6dcc6" />
  </svg>
);

const MIRROR = "matrix(-1 0 0 1 620 0)";

const Fan: React.FC = () => (
  <>
    <path d="M0-4L-47 23A52 52 0 0 0 47 23Z" fill="#edbd48" />
    <path
      d="M-11 11L-34 35M-5 14L-18 47M5 14L18 47M11 11L34 35"
      stroke="#a9761c"
      strokeWidth="2.6"
    />
    <circle cy="33" r="12" fill="#cb1a24" stroke="none" />
  </>
);

const Arm: React.FC = () => (
  <>
    <g transform="translate(175 402) rotate(46)">
      <Fan />
    </g>
    <path
      d="M188 401C209 372 224 304 221 252C218 224 188 222 176 241C153 268 143 328 149 362C153 382 158 391 164 401L161 415L171 404L175 419L181 404L189 414Z"
      fill="#e2e2e1"
    />
    <path
      d="M187 398C206 370 221 304 219 254L209 258C206 304 194 350 180 396Z"
      fill="#acacab"
      stroke="none"
    />
  </>
);

const Eye: React.FC = () => (
  <>
    <path
      d="M237 132Q250 126 261 129Q254 138 237 132Z"
      fill="#f4f4f3"
      stroke="none"
    />
    <path
      d="M242 127H256.5C258 139.5 243 140.5 242 130Z"
      fill="#171314"
      stroke="none"
    />
    <path d="M233 133Q245 124 263 129" strokeWidth="5" />
    <path
      d="M237 123Q249 116 260 121M241 141Q250 144 259 139"
      strokeWidth="2.6"
    />
  </>
);

interface RadishSpiritProps {
  leftArm?: React.Ref<SVGGElement>;
  rightArm?: React.Ref<SVGGElement>;
  body?: React.Ref<SVGGElement>;
  holding?: boolean;
}

/** The radish spirit: fans up to breathe in, down to breathe out, arms
 *  folded while holding. Breathe.tsx turns the arms and swells the body. */
export const RadishSpirit: React.FC<RadishSpiritProps> = ({
  leftArm,
  rightArm,
  body,
  holding,
}) => (
  <svg
    className={`breathe-radish${holding ? " is-holding" : ""}`}
    viewBox="0 0 620 540"
    aria-hidden="true"
  >
    <g
      fill="none"
      stroke="#171314"
      strokeWidth="4.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g>
        <path
          d="M182 391C188 445 200 487 237 515L278 523C288 511 289 497 292 480L299 412ZM436 391C430 445 417 485 370 515L324 520C315 507 315 495 315 480L315 412Z"
          fill="#e2e2e1"
          stroke="none"
        />
        <path
          d="M186 403C234 428 267 474 281 520C289 505 290 495 292 480L299 412ZM319 516C319 484 336 461 355 453C382 445 403 449 418 463L425 443L435 397L315 412L315 491Z"
          fill="#acacab"
          stroke="none"
        />
        <path d="M182 391C188 445 200 487 237 515M292 474C290 503 287 511 278 523M436 391C430 445 417 485 370 515M315 474C315 503 315 511 324 520" />
        <path
          d="M237 513L226 527L244 520L239 529L256 521L253 530L267 521L264 529L279 522M323 519L328 529L335 521L343 530L349 521L358 530L362 520L377 527L370 513"
          fill="#e2e2e1"
          strokeWidth="3.4"
        />
        <path
          d="M221 485L234 484M225 492L234 491M382 484L394 484M385 491L393 491"
          strokeWidth="3"
        />
      </g>
      <g className="breathe-radish-arms">
        <g ref={leftArm} className="breathe-arm-left">
          <Arm />
        </g>
        <g ref={rightArm} className="breathe-arm-right">
          <g transform={MIRROR}>
            <Arm />
          </g>
        </g>
      </g>
      <g ref={body} className="breathe-radish-body">
        <path d="M203 117L230 123L394 122L421 112L314 100Z" fill="#171314" />
        <path
          d="M258 427L262 479L300 481Q330 478 355 483L360 427Z"
          fill="#970b12"
          stroke="none"
        />
        <path
          d="M260 430L264 477L300 479L315 479C321 468 299 472 295 465C299 457 321 453 319 443C313 434 299 434 288 430Z"
          fill="#cb1a24"
          stroke="none"
        />
        <path
          d="M268 441L284 447M305 461C321 459 338 451 348 443M332 459Q342 455 347 449"
          strokeWidth="2.8"
        />
        <path d="M258 427L262 479L300 481Q330 478 355 483L360 427" />
        <path
          d="M176 287C168 339 165 380 184 405C217 426 257 434 309 434C361 434 403 424 432 403C452 370 457 339 442 287L351 188L278 188Z"
          fill="#acacab"
          stroke="none"
        />
        <path
          d="M176 305C168 339 165 380 184 404C236 428 309 428 351 397C396 364 390 314 361 290L319 281C288 283 267 310 226 305Z"
          fill="#e2e2e1"
          stroke="none"
        />
        <path
          d="M232 291L286 231C304 217 332 217 351 235L363 261C363 282 342 276 332 272C314 262 309 268 296 276C278 290 257 290 232 291Z"
          fill="#e2e2e1"
          stroke="none"
        />
        <path d="M173 299C168 339 165 380 184 405C217 426 257 434 309 434C361 434 403 424 432 403C452 370 457 339 442 287M226 305C267 312 286 279 319 279C351 282 373 299 405 298" />
        <path
          d="M230 100C227 131 226 141 213 164C197 197 170 241 171 272C171 291 173 303 175 316L188 326L205 319C236 305 276 243 298 204L315 199L332 200C351 241 373 287 416 305L430 314L442 299C445 256 442 214 418 174C403 149 395 139 393 100Z"
          fill="#acacab"
          stroke="none"
        />
        <path
          d="M228 138C238 126 257 126 280 127C314 130 345 137 373 143C394 160 432 224 434 250C437 276 438 293 441 305L416 305C388 287 365 258 346 220C340 206 337 195 336 183C321 190 299 190 281 183C278 230 215 305 174 309C173 291 171 276 171 272C170 241 197 197 213 164C221 151 225 143 227 135Z"
          fill="#e2e2e1"
          stroke="none"
        />
        <path d="M230 102C227 131 226 141 213 164C197 197 170 241 171 272C171 291 173 303 175 316M205 319C236 305 276 243 298 204M332 200C351 241 373 287 416 305M442 299C445 256 442 214 418 174C403 149 395 139 393 102" />
        <path
          d="M175 314L171 329L179 320L181 333L187 320L191 339L196 320L201 331L206 318"
          fill="#acacab"
          strokeWidth="3.2"
        />
        <path
          d="M415 304L418 317L423 308L429 325L432 310L439 327L440 309L448 318L442 300"
          fill="#e2e2e1"
          strokeWidth="3.2"
        />
        <path
          d="M297 205L301 213L305 199L310 215L314 197L319 217L322 197L327 211L329 196L333 201"
          fill="#acacab"
          strokeWidth="3.2"
        />
        <path
          d="M202 117C217 97 242 81 262 68L262 50C278 41 293 37 312 37C332 37 348 43 357 50L357 67C382 79 405 93 422 111C392 103 351 99 314 100C273 101 231 107 202 117Z"
          fill="#cb1a24"
          stroke="none"
        />
        <path
          d="M319 39C336 40 348 44 356 51L356 68C381 80 403 93 419 109C392 102 361 100 339 100C338 85 330 73 319 62Z"
          fill="#970b12"
          stroke="none"
        />
        <path
          d="M270 50L280 47L282 63L243 103L225 107L272 66Z"
          fill="#fff"
          stroke="none"
        />
        <path d="M202 117C217 97 242 81 262 68L262 50C278 41 293 37 312 37C332 37 348 43 357 50L357 67C382 79 405 93 422 111C392 103 351 99 314 100C273 101 231 107 202 117ZM262 68C288 59 332 59 357 67" />
        <Eye />
        <g transform={MIRROR}>
          <Eye />
        </g>
        <path
          d="M292 139Q307 135 321 137M303 143Q319 141 332 145M239 161L246 162L259 168M192 212L203 213M189 219L200 220M187 226L198 226"
          strokeWidth="2.8"
        />
      </g>
      <g className="breathe-radish-folded">
        <g transform={MIRROR}>
          <g transform="translate(348 342) rotate(-146) scale(0.94)">
            <Fan />
          </g>
          <path
            d="M172 256L177 258L177 310L172 310Z"
            fill="#acacab"
            stroke="none"
          />
          <path
            d="M173 258C154 280 139 326 141 364C143 391 160 406 188 403C246 397 302 384 347 358L360 351L348 346L359 336L345 336L351 325L337 331C296 348 242 358 196 355C178 353 172 342 172 318C174 298 173 278 173 258"
            fill="#e2e2e1"
          />
          <path
            d="M144 376C160 390 181 394 202 390Q276 378 340 346L346 357C302 382.4 246 395.6 188 401.2C165 403 149 391 144 376Z"
            fill="#acacab"
            stroke="none"
          />
        </g>
        <g transform="translate(348 342) rotate(-146) scale(0.94)">
          <Fan />
        </g>
        <path
          d="M167 256L174 262L176 310L170 310Z"
          fill="#e2e2e1"
          stroke="none"
        />
        <path
          d="M168 258C150 280 139 326 141 364C143 391 160 406 188 403C246 397 302 384 347 358L360 351L348 346L359 336L345 336L351 325L337 331C296 348 242 358 196 355C178 353 172 342 172 318C172 298 169 278 168 258"
          fill="#e2e2e1"
        />
        <path
          d="M144 376C160 390 181 394 202 390Q276 378 340 346L346 357C302 382.4 246 395.6 188 401.2C165 403 149 391 144 376Z"
          fill="#acacab"
          stroke="none"
        />
      </g>
    </g>
  </svg>
);
