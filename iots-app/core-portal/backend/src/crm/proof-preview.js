const {createHmac,randomBytes,timingSafeEqual}=require("node:crypto");
const key=randomBytes(32);
function issuePreview(actor,lead,file) {
  const body=Buffer.from(JSON.stringify({actor,lead,file,at:Date.now()})).toString("base64url");
  return body+"."+createHmac("sha256",key).update(body).digest("base64url");
}
function verifyPreview(token,actor,lead,file) {
  try {
    if(typeof token !== "string" || token.length > 1000)return false;
    const [body,signature]=token.split(".");
    const actual=Buffer.from(signature,"base64url"),expected=createHmac("sha256",key).update(body).digest();
    if(actual.length !== expected.length || !timingSafeEqual(actual,expected))return false;
    const value=JSON.parse(Buffer.from(body,"base64url").toString());
    return value.actor===actor && value.lead===lead && value.file===file && value.at<=Date.now() && Date.now()-value.at<15*60*1000;
  }catch{return false;}
}
module.exports={issuePreview,verifyPreview};
