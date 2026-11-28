import type {ModelEntry, ModelPricing} from './types';

/* Kie.ai video routes — the four requested models, each bound to the provider
   model id the Kie docs actually publish. No hardcoded provider balance and no
   invented rate: `pricing` appears only where a rate was read, and the picker
   states "not published" where it was not.

   NSFW filtering is OFF for every model here. `nsfw_checker: false` is the Kie
   field name; the worker forwards it, and tests/kie-pipeline.test.ts asserts it
   survives into the submitted payload so a later refactor cannot quietly turn a
   filter back on. */

const ASPECT = ['16:9','9:16','1:1'] as const;

/* Kie publishes its own scale: "Pay as you go with credits (1 credit = $0.005)",
   so 200 credits is one dollar. Every rate below is the entry rate the
   provider's own price index lists for that model, in credits per second, read
   off kie.ai/pricing on 1 November 2026: wan3.0 video prime 12.2, wan 3.0 video
   8, Wan 2.2 A14B Turbo text to Video 8, bytedance/seedance-2-mini 2.4.

   These are "from" rates - a higher-resolution variant can cost more - which is
   why the picker says "from" instead of presenting the entry rate as the price
   of whatever resolution happens to be dialled. */
const KIE_CREDITS_PER_USD = 200;

function kiePricing(name: string, creditsPerSecond: number): ModelPricing {
  return {
    creditsPerSecond: { entry: creditsPerSecond },
    creditsPerUsd: KIE_CREDITS_PER_USD,
    source: `kie.ai/pricing price index - "${name}", from ${creditsPerSecond} credits per second`,
    checkedAt: "2026-11-01",
    official: true,
  };
}

const wanPrimePricing = kiePricing("wan3.0 video prime", 12.2);
const wan3Pricing = kiePricing("wan 3.0 video", 8);
const wan22Pricing = kiePricing("Wan 2.2 A14B Turbo API text to Video", 8);
const seedanceMiniPricing = kiePricing("bytedance/seedance-2-mini", 2.4);
const wan26FlashPricing: ModelPricing = {
  creditsPerSecond: { entry: 4, "720p": 4, "1080p": 6 },
  creditsPerUsd: KIE_CREDITS_PER_USD,
  source: 'kie.ai/wan-2-6-flash - 720p silent 20/40/60 credits (5/10/15s = 4/s), 1080p silent 30/60/90 credits (6/s)',
  checkedAt: "2026-11-03",
  official: true,
};


export const kieWan3Prime:ModelEntry={
  id:'kie-wan-3-prime',provider:'kie',surface:'video',label:'Wan 3.0 Prime · Kie.ai',
  roles:{start:1,end:1,video:1},
  settings:{
    sound:{type:'boolean',default:false},

    mode:{type:'enum',values:['t2v','i2v','ff2lf','r2v','v2v'],default:'t2v'},

    aspectRatio:{type:'enum',values:ASPECT,default:'16:9'},
    resolution:{type:'enum',values:['480p','720p','1080p'],default:'720p'},
    duration:{type:'enum',values:['5','10'],default:'5'},
  },
  pricing:wanPrimePricing,
};

export const kieWan3:ModelEntry={
  id:'kie-wan-3',provider:'kie',surface:'video',label:'Wan 3.0 · Kie.ai',
  roles:{start:1,end:1,video:1},
  settings:{
    sound:{type:'boolean',default:false},

    mode:{type:'enum',values:['t2v','i2v','ff2lf','r2v','v2v'],default:'t2v'},

    aspectRatio:{type:'enum',values:ASPECT,default:'16:9'},
    resolution:{type:'enum',values:['480p','720p','1080p'],default:'720p'},
    duration:{type:'enum',values:['5','10','15'],default:'5'},
  },
  pricing:wan3Pricing,
};

export const kieWan22:ModelEntry={
  id:'kie-wan-2-2',provider:'kie',surface:'video',label:'Wan 2.2 · Kie.ai',
  /* No source-video slot: the worker's spec for wan/2-2 marks video:false, so
     offering one would only produce a request the provider side refuses. */
  roles:{start:1},
  settings:{
    aspectRatio:{type:'enum',values:ASPECT,default:'16:9'},
    resolution:{type:'enum',values:['480p','720p'],default:'720p'},
    duration:{type:'enum',values:['5','10'],default:'5'},
  },
  pricing:wan22Pricing,
};

export const kieSeedance2Mini:ModelEntry={
  id:'kie-seedance-2-mini',provider:'kie',surface:'video',label:'Seedance 2.0 Mini · Kie.ai',
  roles:{start:1,end:1,video:1},
  settings:{
    sound:{type:'boolean',default:false},

    /* Documented input scenarios, which the provider treats as mutually
       exclusive: text-to-video, single-frame i2v, first+last frame, and
       multimodal reference-to-video. The last one IS the edit/extend path -
       Seedance has no separate -edit or -extend model id on Kie. */
    mode:{type:'enum',values:['t2v','i2v','ff2lf','r2v'],default:'t2v'},
    generateAudio:{type:'boolean',default:false},
    aspectRatio:{type:'enum',values:ASPECT,default:'16:9'},
    resolution:{type:'enum',values:['480p','720p'],default:'720p'},
    duration:{type:'enum',values:['5','10','15'],default:'5'},
  },
  pricing:seedanceMiniPricing,
};

/* Wan 2.6 Flash - the newest Wan on Kie, and not one model but a family. The
   ids and input fields below come from its own docs pages:
     wan/2-6-flash-image-to-video -> prompt, image_urls, resolution, duration
     wan/2-6-flash-video-to-video -> prompt, video_urls, resolution, duration
   Note it uses image_urls/video_urls, unlike Wan 3.0 which uses first_frame_url. */
export const kieWan26FlashI2V:ModelEntry={
  id:'kie-wan-2-6-flash-i2v',provider:'kie',surface:'video',label:'Wan 2.6 Flash · Image→Video · Kie.ai',
  roles:{start:1},
  settings:{
    sound:{type:'boolean',default:false},
    resolution:{type:'enum',values:['720p','1080p'],default:'720p'},
    duration:{type:'enum',values:['5','10','15'],default:'5'},
  },
  pricing:wan26FlashPricing,
};

export const kieWan26FlashV2V:ModelEntry={
  id:'kie-wan-2-6-flash-v2v',provider:'kie',surface:'video',label:'Wan 2.6 Flash · Video→Video · Kie.ai',
  /* Kie's wan/2-6-flash-video-to-video schema accepts 1-3 source videos in
     video_urls (no image_urls and no aspect_ratio). */
  roles:{video:3},
  settings:{
    sound:{type:'boolean',default:false},
    resolution:{type:'enum',values:['720p','1080p'],default:'720p'},
    duration:{type:'enum',values:['5','10'],default:'5'},
  },
  pricing:wan26FlashPricing,
};

export const KIE_VIDEO_MODELS:readonly ModelEntry[]=[
  kieWan26FlashI2V,
  kieWan26FlashV2V,
  kieWan3Prime,
  kieWan3,
  kieWan22,
  kieSeedance2Mini,
];

/** Money for one second at a resolution, or null when the rate is unpublished. */
export function pricePerSecond(model:ModelEntry,resolution:string):number|null{
  if(!model.pricing)return null;
  /* A per-resolution rate wins when one was read; otherwise the provider's
     published entry rate is the honest "from" figure. */
  const credits=model.pricing.creditsPerSecond[resolution] ?? model.pricing.creditsPerSecond.entry;
  if(!credits)return null;
  return credits/model.pricing.creditsPerUsd;
}

/** What a press costs: rate × seconds, or null when either is unknown. */
export function priceFor(model:ModelEntry,resolution:string,seconds:number):number|null{
  const rate=pricePerSecond(model,resolution);
  return rate===null?null:rate*seconds;
}
