import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import express from "express";
import jwt from "jsonwebtoken";
import Household from "../src/models/Household.js";
import User from "../src/models/User.js";
import AuthSession from "../src/models/AuthSession.js";
import Expense from "../src/models/Expense.js";
import { requireAuth } from "../src/middleware/auth.js";
import { importMaxWorkbook } from "../src/controllers/maxWorkbookController.js";

const uri = process.env.MAX_TEST_MONGODB_URI;
test("authenticated workbook imports reconcile against MongoDB", {skip: !uri}, async () => {
  const dbName = `max_workbook_test_${crypto.randomBytes(12).toString("hex")}`;
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  await mongoose.connect(uri, {dbName});
  let server;
  try {
    const household = await Household.create({name:"Test", bankConnections:[{companyId:"max"}]});
    const user = await User.create({email:"test@example.com", name:"Test", passwordHash:"unused", householdId:household._id});
    const session = await AuthSession.create({userId:user._id, tokenHash:"test", expiresAt:new Date(Date.now()+60000), absoluteExpiresAt:new Date(Date.now()+60000)});
    const token = jwt.sign({sub:String(user._id), sid:String(session._id)}, process.env.JWT_SECRET);
    const app=express(); app.use(express.json());
    app.post("/api/bank/credentials/:connectionId/max-workbook", requireAuth, importMaxWorkbook);
    app.use((err,req,res,next)=>res.status(500).json({message:err.message}));
    server = await new Promise(resolve => {const instance=app.listen(0,"127.0.0.1",()=>resolve(instance));});
    const url=`http://127.0.0.1:${server.address().port}/api/bank/credentials/${household.bankConnections[0]._id}/max-workbook`;
    const row={date:"2026-12-01", description:"Example", account_id:"1234", original_amount:"12", original_currency:"₪", charged_amount:null, status:"pending"};
    const send=async rows=>{const response=await fetch(url,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${token}`},body:JSON.stringify({transactions:rows})}); const body=await response.json(); assert.equal(response.status,200,JSON.stringify(body));return body;};
    assert.equal((await send([row])).imported,1);
    const doc=await Expense.findOne();
    await Expense.updateOne({_id:doc._id},{$set:{isUserAltered:true,category:"Custom"}});
    assert.equal((await send([{...row,charged_amount:"13",charged_currency:"₪",charge_date:"2027-01-03",status:"posted"}])).updated,1);
    const updated=await Expense.findById(doc._id);
    assert.equal(updated.status,"posted"); assert.equal(updated.amount,13); assert.equal(updated.category,"Custom");
    assert.equal((await send([row])).unchanged,1); assert.equal(await Expense.countDocuments(),1);
    assert.equal((await send([row,row])).ambiguous,2);
    // An expense previously imported by the server-side scraper is updated in place.
    const legacy = await Expense.create({householdId:household._id, source:"israeli-bank-scrapers", sourceCompanyId:"max",
      sourceConnectionKey:String(household.bankConnections[0]._id), sourceAccountId:"1234", date:new Date("2026-12-02T00:00:00Z"),
      amount:20, transactionType:"expense", status:"pending", description:"Legacy shop", merchant:"Legacy shop"});
    assert.equal((await send([{...row,date:"2026-12-02",description:"Legacy shop",original_amount:"20",charged_amount:"20",charged_currency:"₪",status:"posted"}])).updated,1);
    assert.equal((await Expense.findById(legacy._id)).status,"posted");
    assert.equal(await Expense.countDocuments(),2);
    const denied=await fetch(url,{method:"POST",headers:{"content-type":"application/json"},body:'{"transactions":[]}'});
    assert.equal(denied.status,401);
  } finally {
    if (server) await new Promise(resolve=>server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    if (previousSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET=previousSecret;
  }
});
