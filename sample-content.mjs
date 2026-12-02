// Made-up accounts and contacts for an implementation-team pipeline demonstration.
export const extraDeals = [
  ['d10', 'Trade-order estimator', 'Orchid Supply', 'Della Park', 5400, 'new', '2027-02-11'],
  ['d11', 'Workshop waitlist', 'Commonfield', 'Ren Diaz', 3600, 'new', '2027-02-02'],
  ['d12', 'Subscription account tools', 'Fieldwork Goods', 'Jules Singh', 11400, 'qualified', '2027-02-18'],
  ['d13', 'Product launch kit', 'Juniper Atlas', 'Dev Monroe', 9200, 'qualified', '2027-02-23'],
  ['d14', 'Instructor reporting', 'Brightvale Learning', 'Dani Cho', 7400, 'qualified', '2027-02-25'],
  ['d15', 'Inventory exceptions pilot', 'Orchid Supply', 'Maya Chen', 13800, 'proposal', '2027-02-12'],
  ['d16', 'Leasing inquiry portal', 'Yardlight Homes', 'Kit Alvarez', 17600, 'proposal', '2027-02-22'],
  ['d17', 'Program access pages', 'Commonfield', 'Ira Bell', 7800, 'proposal', '2027-02-26'],
  ['d18', 'Wholesale catalog pilot', 'Harbor & Finch', 'Leah Kim', 6800, 'won', '2026-11-20'],
  ['d19', 'Fulfillment pulse report', 'Fieldwork Goods', 'Jules Singh', 5100, 'won', '2026-11-25'],
  ['d20', 'Course registration refresh', 'Brightvale Learning', 'Dani Cho', 8200, 'won', '2026-11-30'],
];

export const sampleNotes = {
  d01: 'Leah wants the spring collection to build on the completed wholesale catalog. Start with a single collection page; she still needs to confirm photography and whether wholesale pricing stays in the same system.',
  d02: 'Keep the existing project URLs when moving the studio portfolio. Jacob will export the current sitemap after the next exhibition; no CMS choice has been made.',
  d03: 'Ira wants a short launch page for a public workshop series. Commonfield is separately reviewing access information and a waitlist, so do not promise either as part of this scope.',
  d04: 'Maya confirmed the dispatch and customer-service teams need separate views. The inventory exception trial is a smaller pilot; use its findings for the broader portal scope.',
  d05: 'Bramble needs a status page for assembly partners across three sites. Owen can provide two representative helpdesk workflows but still needs approval for external logins.',
  d06: 'Nora’s team approved a phased rebuild: product discovery and checkout first, then subscription account changes. Confirm the migration freeze date before committing to launch week.',
  d07: 'Ari liked the progress checklist and wants an email handoff after account setup. Ask their customer success lead to review the confirmation copy before sign-off.',
  d08: 'The resource index is live. Sana accepted the handoff checklist and will own the quarterly update; new filters can be scoped after the first update cycle.',
  d09: 'The booking flow is live. Theo’s team has the accessibility checklist and a local copy of the confirmation templates.',
  d10: 'Della wants trade customers to get a preliminary quote without calling dispatch. Verify tiered pricing and shipping territory before preparing even a rough estimate.',
  d11: 'Ren expects the first ceramics workshop to fill in a day. A simple time-stamped waitlist may be enough; ask whether cancelled slots should be released manually.',
  d12: 'Jules wants subscribers to skip a delivery without support. Keep the account tool small and use the checkout rebuild’s identity rather than introducing a second login.',
  d13: 'Dev confirmed two hardware products for the early-access launch. The first pass needs a clear spec comparison and a distributor interest form, not a full store.',
  d14: 'Dani has three sample instructor reports from the registration refresh. Agree on completion and enrollment definitions before work on dashboards starts.',
  d15: 'Two warehouses will trial a narrow exception queue: stock mismatch and delayed replenishment only. Include a clear export for the weekly operations meeting.',
  d16: 'Kit asked for a mobile leasing funnel with viewing slots. Show unit availability and a contact handoff; applications and document intake are outside this phase.',
  d17: 'Ira expects plain-language participation guidelines, transport and access information on every program page. Ask their access reviewer to test the pilot before rollout.',
  d18: 'The pilot catalog is handed over. Leah can publish a trade collection without editing code; consumer-facing collection pages are tracked in Brand rollout.',
  d19: 'The weekly fulfillment report is shipped. Jules approved the live counts and will compare them against the first monthly cycle before suggesting automation.',
  d20: 'Registration refresh is complete. Dani confirmed reduced manual reconciliation in the pilot review; the separate instructor reporting opportunity is still open.'
};

export const extraTasks = [
  ['t4','d15','Confirm weekly export columns with Maya',-2,false],
  ['t5','d10','Ask Della for sample trade quote tiers',1,false],
  ['t6','d12','Map skip-delivery flow to checkout ownership',4,false],
  ['t7','d16','Review leasing inquiry exclusions with Kit',0,false],
  ['t8','d17','Share access copy with Commonfield reviewer',3,false],
  ['t9','d13','Collect two product comparison sheets',5,false],
  ['t10','d14','Check instructor report field definitions',6,false],
  ['t11','d18','File catalog handoff and confirm owner',-7,true],
  ['t12','d20','Verify registration export after first intake',-1,true]
];

export const extraActivity = [
  ['a4','Scheduled a leasing scope review','Yardlight Homes · mobile viewing request confirmed','2026-12-02T05:00:00Z'],
  ['a5','Closed Course registration refresh','Brightvale Learning · operations accepts handoff','2026-11-30T14:30:00Z'],
  ['a6','Added Workshop waitlist','Commonfield · manual cancellation release to validate','2026-11-30T09:20:00Z'],
  ['a7','Qualified Subscription account tools','Fieldwork Goods · reuse checkout identity','2026-11-29T09:00:00Z'],
  ['a8','Moved Inventory exceptions pilot to Proposal','Orchid Supply · two warehouses in scope','2026-11-27T14:40:00Z'],
  ['a9','Closed Fulfillment pulse report','Fieldwork Goods · first monthly review scheduled','2026-11-25T15:00:00Z'],
  ['a10','Closed Wholesale catalog pilot','Harbor & Finch · catalog editor handed over','2026-11-20T16:00:00Z']
];

export const sampleViews = [
  {id:'v-samples-proposal',name:'Proposal review',query:'',stage:'proposal',owner:'',priority:'',sort:'close',layout:'board'},
  {id:'v-samples-alex',name:'Alex’s priority work',query:'',stage:'',owner:'Alex Morgan',priority:'High',sort:'value',layout:'table'}
];

// Owners follow the account or the workstream, not a hidden numeric scoring rule.
export const sampleAssignment = {
  d10:[1,'Standard'], d11:[0,'Standard'], d12:[2,'High'], d13:[0,'Standard'], d14:[1,'High'],
  d15:[0,'Standard'], d16:[2,'High'], d17:[1,'Standard'], d18:[0,'Standard'], d19:[2,'Standard'], d20:[1,'Standard']
};
