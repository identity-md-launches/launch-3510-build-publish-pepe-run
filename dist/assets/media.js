/**
 * The six pinned media packs (media/ at bddb39f5…), shipped unchanged under dist/media/.
 * Manifests are fetched at start-up; images decode before the first frame is drawn.
 */

                                                                    

                           
              
             
               
                                       
                      
                                                                                                                    
                               
 
                                                                  
                               
                                 
                                   
                                                       
                                                                         
                    
 

                                           
                                                                                                                                                   
                             
                    
                     
                   
                      
                                      
                    
 

                            
                                        
              
                             
                                          
                    
                                                                         
 
                                                                                       

/** cue name -> [startMs, endMs), end exclusive. */
                                                    

                        
                      
                 
                   
             
                            
                          
                           
 

export const MEDIA_URL = {
  chars: "./media/characters/characters.json",
  charImg: "./media/characters/characters.png",
  bg: "./media/backgrounds/backgrounds.json",
  bgImg: "./media/backgrounds/backgrounds.png",
  obs: "./media/obstacles/obstacles.json",
  obsImg: "./media/obstacles/obstacles.png",
  cues: "./media/sfx/cues.json",
  cuesWav: "./media/sfx/cues.wav",
  music: "./media/music/run.ogg",
  logo: "./media/logo/logo.png",
}         ;

async function json   (url        )             {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return (await r.json())     ;
}

function image(url        )                            {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`${url}: image failed to load`));
    img.src = url;
  });
}

export async function loadMedia()                 {
  const [chars, bg, obs, cues, charImg, bgImg, obsImg] = await Promise.all([
    json              (MEDIA_URL.chars),
    json            (MEDIA_URL.bg),
    json             (MEDIA_URL.obs),
    json      (MEDIA_URL.cues),
    image(MEDIA_URL.charImg),
    image(MEDIA_URL.bgImg),
    image(MEDIA_URL.obsImg),
  ]);
  return { chars, bg, obs, cues, charImg, bgImg, obsImg };
}
