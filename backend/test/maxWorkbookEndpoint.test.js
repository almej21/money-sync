import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import Expense from "../src/models/Expense.js";
import Household from "../src/models/Household.js";
import { importMaxWorkbook } from "../src/controllers/maxWorkbookController.js";

const connectionId = "507f1f77bcf86cd799439012";
const householdId = "507f1f77bcf86cd799439011";
const userId = "507f1f77bcf86cd799439013";
const baseRow = {date:"2026-12-01", description:"A merchant", account_id:"1234", original_amount:"12", original_currency:"₪", charged_amount:null, status:"pending"};

test("HTTP import adds once, updates pending to posted, and refuses ambiguous rows", async (t) => {
  const originals = { hf:Household.findById, hfu:Household.findOneAndUpdate, hu:Household.updateOne,
    ef:Expense.find, ec:Expense.create, eu:Expense.updateOne };
  const records = [];
  Household.findById = () => ({ lean:async () => ({_id:householdId, bankConnections:[{_id:connectionId, companyId:"max", visibilityScope:"shared"}]}) });
  Household.findOneAndUpdate = async () => ({_id:householdId});
  Household.updateOne = async () => ({});
  Expense.find = (filter) => ({limit:() => ({lean:async () => filter.maxWorkbookKey ? records.filter(x => x.maxWorkbookKey === filter.maxWorkbookKey) : []})});
  Expense.create = async (doc) => {records.push({...doc, _id: String(records.length + 1)});};
  Expense.updateOne = async (filter, update) => { Object.assign(records.find(x => x._id === filter._id), update.$set); };
  t.after(() => {Household.findById=originals.hf; Household.findOneAndUpdate=originals.hfu; Household.updateOne=originals.hu; Expense.find=originals.ef; Expense.create=originals.ec; Expense.updateOne=originals.eu;});
  const app = express(); app.use(express.json());
  app.use((req,res,next) => { req.user={_id:userId, householdId, role:"manager"}; next(); });
  app.post('/api/bank/credentials/:connectionId/max-workbook', importMaxWorkbook);
  app.use((err,req,res,next) => res.status(500).json({message:err.message}));
  const server = await new Promise(resolve => {const s=app.listen(0,'127.0.0.1',() => resolve(s));});
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/api/bank/credentials/${connectionId}/max-workbook`;
  const send = async transactions => {const r=await fetch(url, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({transactions})}); return [r.status,await r.json()];};
  let [status,result] = await send([baseRow]);
  assert.equal(status,200); assert.equal(result.imported,1); assert.equal(records[0].status,'pending');
  records[0].isUserAltered = true; records[0].category = 'Custom';
  [status,result] = await send([{...baseRow,status:'posted',charged_amount:'13',charged_currency:'₪',charge_date:'2027-01-03'}]);
  assert.equal(status,200); assert.equal(result.updated,1); assert.equal(records[0].amount,13); assert.equal(records[0].status,'posted'); assert.equal(records[0].category,'Custom');
  [status,result] = await send([baseRow]);
  assert.equal(result.unchanged,1); assert.equal(records[0].status,'posted');
  [status,result] = await send([baseRow,baseRow]);
  assert.equal(result.ambiguous,2); assert.equal(records.length,1);
  [status] = await send([{...baseRow,date:'2026-02-31'}]); assert.equal(status,400);
});
