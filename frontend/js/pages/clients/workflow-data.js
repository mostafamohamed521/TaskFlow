export const projects = [
    { name: "Restaurant Website", description: "Website redesign and online presence", progress: 75, start: "Oct 20, 2026", due: "Nov 30, 2026", lead: "Ava Robinson" },
    { name: "Menu Design", description: "Digital menu and print assets", progress: 100, start: "Oct 15, 2026", due: "Oct 30, 2026", lead: "Michael Turner" },
    { name: "Brand Identity", description: "Logo, guidelines and brand assets", progress: 40, start: "Nov 10, 2026", due: "Dec 15, 2026", lead: "Daniel Green" }
];

export const clients = [
    ["Northstar Studio","Northstar Studio","contact@northstar.studio","+20 111 204 5566","Active","Nov 10, 2026","Nov 12, 2026",[0,1,2]],
    ["RestoBite","RestoBite Co.","hello@restobite.co","+20 100 988 3321","Active","Nov 8, 2026","Nov 11, 2026",[0,1]],
    ["Globiq","Globiq Solutions","projects@globiq.io","+20 127 445 7788","Invited","Nov 5, 2026","Nov 6, 2026",[0,1,2]],
    ["DeltaGuard","DeltaGuard LLC","info@deltaguard.co","+20 109 332 1144","Active","Nov 2, 2026","Nov 9, 2026",[2]],
    ["Lumen Media","Lumen Media","team@lumenmedia.co","+20 122 667 9900","Archived","Oct 28, 2026","Oct 28, 2026",[0,1]],
    ["PixelCraft","PixelCraft Agency","hello@pixelcraft.co","+20 115 442 7710","Active","Oct 25, 2026","Nov 11, 2026",[0,1,2]],
    ["BrightWave","BrightWave Studio","contact@brightwave.co","+20 114 990 2211","Invited","Oct 20, 2026","Oct 21, 2026",[2]],
    ["Turner Media","Turner Media","info@turnermedia.co","+20 112 334 6677","Active","Oct 18, 2026","Nov 10, 2026",[1,2]]
].map(([name,company,email,phone,status,created,activity,projects],id)=>({
    id,name,company,email,phone,status,created,activity,projects,type:"Corporate Client",
    contact:id===0?"Ethan Harris":name, role:id===0?"Operations Director":"",
    notes:id===0?"Long-term client. Focus on timely reviews and high-quality deliverables.":""
}));

export const mealFiles = [
    {name:"Homepage_Design_V2.pdf",size:"4.8 MB"},
    {name:"Design_Assets.zip",size:"12.4 MB"}
];
export const deliverables = [
    ["Homepage Design","Final homepage with updated layout",0,2,"Nov 11, 2026","Awaiting Review"],
    ["Menu Mockups","Menu pages and item layouts",0,1,"Oct 30, 2026","Approved"],
    ["Restaurant Branding","Logo, colors and brand assets",0,1,"Oct 28, 2026","Approved"],
    ["Mobile Design (Revisions)","Updated mobile screens per feedback",0,3,"Nov 7, 2026","Changes Requested"],
    ["Final Assets Package","All approved design assets (export)",0,1,"Nov 5, 2026","Awaiting Review"],
    ["Brand Guidelines","Brand standards, colors and typography.",2,1,"Nov 9, 2026","Approved"],
    ["Website Prototype","Interactive prototype for main user flows.",1,1,"Nov 8, 2026","Approved"]
].map(([name,description,project,number,date,status],id)=>({id,name,description,project,versions: [
    {number,date,status,notes:id===0?"Updated layout, hero section, refined content, and responsive adjustments.":description,files:id===0?mealFiles:[]},
    ...(id===0 ? [
        {number:1,date:"Oct 30, 2026",status:"Approved",notes:"Initial homepage design and structure with main sections and content.",files:[]},
        {number:3,date:"Nov 13, 2026",status:"Draft",notes:"Minor UI refinements and content updates based on latest feedback.",files:[]}
    ]:[])
],comments:id===0?[
    {name:"Client Review",date:"Nov 7, 2026",text:"The overall layout looks great! Please update the hero image with a higher resolution version."},
    {name:"Project Team",date:"Nov 8, 2026",text:"We've updated the hero image and improved the section spacing in Version 2."},
    {name:"Client Review",date:"Nov 11, 2026",text:"Much better! Ready to review the final version."}
]:[]}));

export const milestones = [
    ["Discovery & Plan","Confirm requirements, scope and project plan.","Oct 20, 2026",100],
    ["Design & Mockups","Deliver the website design and key page mockups.","Oct 27, 2026",100],
    ["Development & Integration","Build, integrate features, and test.","Nov 12, 2026",70],
    ["Final Review","Share the near-final version for your review and feedback.","Nov 18, 2026",75],
    ["Launch","Publish the live website and hand over the final assets.","Nov 30, 2026",0]
];

export const requests = [
    [5,"Adjust hero section content","Update the main headline and add a clear call-to-action button.",0,2,"High","Open","Nov 11, 2026"],
    [4,"Update menu items and prices","Please update the menu section with the latest items and pricing.",1,1,"Medium","In Progress","Nov 9, 2026"],
    [3,"Improve mobile responsiveness","The layout needs better alignment on mobile screens.",0,1,"High","Resolved","Nov 6, 2026"],
    [2,"Change contact form fields","Add a phone number field and make the message field required.",3,3,"Medium","Closed","Nov 2, 2026"],
    [1,"Update brand colors","Use the new brand color palette (green & beige) across the website.",2,1,"Low","Open","Oct 30, 2026"]
].map(([id,title,text,deliverable,version,priority,status,date])=>({id,title,text,deliverable,version,priority,status,date,updates:[]}));

export const activity = [
    ["New Version Shared","A new version (V3) of Homepage Design has been shared with you.","Nov 13, 2026",0,"versions"],
    ["Change Request Resolved","Your change request has been resolved with a new version.","Nov 13, 2026",0,"change-requests"],
    ["Change Request Created","You requested changes for Homepage Design (V2).","Nov 11, 2026",0,"change-requests"],
    ["Deliverable Submitted","Homepage Design (V2) was submitted for your review.","Nov 11, 2026",0,"deliverable"],
    ["Review Completed","You approved Menu Mockups (V1).","Oct 30, 2026",0,"deliverable"],
    ["New Deliverable Shared","Menu Mockups (V1) has been shared with you.","Oct 30, 2026",0,"deliverable"]
];