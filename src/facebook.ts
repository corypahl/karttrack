export const facebookPageUrl="https://www.facebook.com/profile.php?id=100063490541783";
export function facebookEmbedWidth(width:number):number{
 return Number.isFinite(width)?Math.max(0,Math.min(500,Math.floor(width))):0;
}
export function facebookEmbedUrl(width:number):string{
 const url=new URL("https://www.facebook.com/plugins/page.php");
 url.search=new URLSearchParams({href:facebookPageUrl,tabs:"timeline",width:String(Math.max(180,facebookEmbedWidth(width))),height:"540",small_header:"true",adapt_container_width:"true",hide_cover:"true",show_facepile:"false"}).toString();
 return url.toString();
}
