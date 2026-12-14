const { fetchCrm } = require("./client");

module.exports = function registerCrm(router, { pool }) {
  require('./lead-followups')(router,{pool});
  require('./agreements')(router,{pool});
  require("./collections")(router, {pool});
  require("./member-offices")(router,{pool});
  require("./member-welcome").register(router,{pool});
  require("./access").registerAccess(router,{pool});
  async function read(req, res) {
    res.set("Cache-Control", "no-store");
    const [roles] = await pool.execute(
      "SELECT role_code FROM employee_roles WHERE employee_id=?",
      [req.session.employee_id],
    );
    if (!roles.some(role => ["general-manager", "senior-manager", "chairman", "lead-manager"].includes(role.role_code))) {
      return res.status(403).json({ message: "Your role does not have CRM access." });
    }
    if (req.params.id && !/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ message: "Choose a numeric CRM lead ID." });
    }
    try {
      const user={id:req.session.employee_id,manage:roles.some(r=>["general-manager","senior-manager"].includes(r.role_code)),chairman:roles.some(r=>r.role_code==="chairman"),lead:roles.some(r=>r.role_code==="lead-manager")};
      if(require("./access").limited(user)&&(req.params.resource||req.path.endsWith("/resources")))return res.status(403).json({message:"Lead Managers may view only manager-granted leads."});
      const path = req.params.resource ? "resources/" + encodeURIComponent(req.params.resource) : req.path.endsWith("/resources") ? "resources" : req.params.id ? "leads/" + req.params.id : "leads";
      const result=path.startsWith("leads") ? await require("./snapshot").readSnapshot(pool,req.params.id,req.query,user) : await fetchCrm(path,req.query);
      res.json({...result,permissions:user});
    } catch (error) {
      res.status(error.status || 502).json({ message: error.message });
    }
  }
  router.get("/api/auth/crm/resources", read);
  router.get("/api/auth/crm/resources/:resource", read);
  router.get("/api/auth/crm/leads", read);
  router.get("/api/auth/crm/leads/:id", read);
};
