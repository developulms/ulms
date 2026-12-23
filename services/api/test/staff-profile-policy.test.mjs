import test from "node:test";
import assert from "node:assert/strict";
import { normalizeStaffProfile, projectStaffDirectoryEntry } from "../src/people/staff-profile-policy.mjs";
const profile = (overrides = {}) => ({ staffId:"staff-1", displayName:"A. Example", employmentStatus:"active", startDate:"2025-09-01", affiliations:[{organizationUnitId:"dept-1",title:"Lecturer",isPrimary:true,effectiveFrom:"2025-09-01"}], ...overrides });
test("normalizes a valid profile and freezes profile and affiliations",()=>{const p=normalizeStaffProfile(profile());assert.equal(p.employmentStatus,"active");assert.equal(Object.isFrozen(p),true);assert.equal(Object.isFrozen(p.affiliations[0]),true);});
test("supports draft profiles with no employment start date",()=>{assert.equal(normalizeStaffProfile(profile({employmentStatus:"draft",startDate:null})).employmentStatus,"draft");});
test("requires valid lifecycle dates",()=>{assert.throws(()=>normalizeStaffProfile(profile({startDate:"2025-02-30"})));assert.throws(()=>normalizeStaffProfile(profile({startDate:"2025-09-01",endDate:"2025-08-31"})));assert.throws(()=>normalizeStaffProfile(profile({employmentStatus:"ended",endDate:null})));assert.throws(()=>normalizeStaffProfile(profile({employmentStatus:"active",startDate:null})));});
test("validates affiliation uniqueness, primary designation and effective dates",()=>{const a={organizationUnitId:"dept-1",title:"Lecturer",isPrimary:true,effectiveFrom:"2025-09-01"};assert.throws(()=>normalizeStaffProfile(profile({affiliations:[a,a]})),/only once/);assert.throws(()=>normalizeStaffProfile(profile({affiliations:[a,{...a,organizationUnitId:"dept-2"}]})),/at most one/);assert.throws(()=>normalizeStaffProfile(profile({affiliations:[{...a,effectiveFrom:"2025-09-01",effectiveTo:"2025-08-31"}]})));});
test("directory projection excludes employee number unless explicitly requested and never exposes undeclared data",()=>{const p=profile({employeeNumber:"EMP-007",email:"private@example.invalid",payrollAccount:"secret"});const basic=projectStaffDirectoryEntry(p);assert.equal("employeeNumber" in basic,false);assert.equal("email" in basic,false);assert.equal("payrollAccount" in basic,false);assert.equal(projectStaffDirectoryEntry(p,{includeEmployeeNumber:true}).employeeNumber,"EMP-007");});
test("rejects malformed profile and unsupported status",()=>{assert.throws(()=>normalizeStaffProfile(null));assert.throws(()=>normalizeStaffProfile(profile({employmentStatus:"terminated"})));});

test("rejects unknown and tenant/security-sensitive profile fields",()=>{
 for (const key of ["tenantId","passwordHash","payrollAccount","email","credentialSecret"]) {
  assert.throws(()=>normalizeStaffProfile({...profile(),[key]:"must-not-cross-policy"}),/unsupported fields/);
 }
});
test("rejects accessors, symbols, non-plain records and malformed affiliation flags without invoking getters",()=>{
 let invoked=false;
 const accessor=profile();
 Object.defineProperty(accessor,"displayName",{enumerable:true,get(){invoked=true;return "A. Example";}});
 assert.throws(()=>normalizeStaffProfile(accessor),/accessor/);
 assert.equal(invoked,false);
 const symbolProfile=profile();
 symbolProfile[Symbol("hidden")]="value";
 assert.throws(()=>normalizeStaffProfile(symbolProfile),/unsupported fields/);
 assert.throws(()=>normalizeStaffProfile(Object.assign(Object.create({tenantId:"tenant-a"}),profile())),/plain object/);
 assert.throws(()=>normalizeStaffProfile(profile({affiliations:[{organizationUnitId:"dept-1",title:"Lecturer",isPrimary:"yes",effectiveFrom:"2025-09-01"}]})),/isPrimary must be a boolean/);
});

test("directory projection ignores unapproved data without invoking its getters",()=>{
 let invoked=false;
 const p=profile();
 Object.defineProperty(p,"payrollAccount",{enumerable:true,get(){invoked=true;return "secret";}});
 const entry=projectStaffDirectoryEntry(p);
 assert.equal("payrollAccount" in entry,false);
 assert.equal(invoked,false);
});
test("directory projection rejects accessor-backed approved attributes",()=>{
 const p=profile();
 Object.defineProperty(p,"displayName",{enumerable:true,get(){throw new Error("must not run");}});
 assert.throws(()=>projectStaffDirectoryEntry(p),/cannot read accessor/);
});
