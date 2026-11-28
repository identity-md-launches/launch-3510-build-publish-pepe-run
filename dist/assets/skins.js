/**
 * Skins come from the pinned character atlas (media/characters/characters.json + characters.png).
 * Each skin is one atlas row; every cell is drawn with the shared foot anchor (32, 60).
 * The engine gives every skin the same hitbox; only Royal adds its extra life.
 */
                                                      

                                                

                       
             
               
             
                                        
              
                
               
 

export let SKINS                  = [];

export function initSkins(m              )       {
  SKINS = m.skins
    .slice()
    .sort((a, b) => a.row - b.row)
    .map((s) => ({
      id: s.id,
      name: s.name,
      tier: s.tier === "free" ? "free" : s.tier === "royal" ? "royal" : "premium",
      row: s.row,
      blurb: s.description,
      perk: s.perk?.disclosure ?? "",
    }));
}

export const skinById = (id        )       => SKINS.find((s) => s.id === id) ?? SKINS[0] ;

/** Atlas columns: 0-3 run, 4-5 duck, 6 jump-rise, 7 jump-fall. */
                                                            

/**
 * Column for an animation at a given animation clock (ms). The clock already runs faster with speed
 * (main.ts scales it by speed / base speed, capped so a run frame never lasts under 45 ms).
 */
export function column(m              , anim      , clockMs        )         {
  const a = m.animations[anim];
  const total = a.frameMs.reduce((x, y) => x + y, 0);
  if (!total) return a.columns[0] ;
  let t = ((clockMs % total) + total) % total;
  for (let i = 0; i < a.columns.length; i++) {
    t -= a.frameMs[i] ;
    if (t < 0) return a.columns[i] ;
  }
  return a.columns[0] ;
}

/** Draw one atlas cell so the manifest anchor lands on (ax, ay). Native size, never scaled. */
export function drawCharacter(g                          , media       , skin      , col        , ax        , ay        )       {
  const m = media.chars;
  const { w, h } = m.cell;
  g.drawImage(media.charImg, col * w, skin.row * h, w, h, Math.round(ax - m.anchor.x), Math.round(ay - m.anchor.y), w, h);
}
