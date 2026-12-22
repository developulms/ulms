import test from "node:test";
import assert from "node:assert/strict";
import { isLearningCourseSpace, isLearningCourseSpaceList } from "./learning-contract.mjs";

const course=()=>({courseOfferingId:"offering-1",courseId:"course-1",courseCode:"CS101",courseTitle:"Introduction to Computing",courseDescription:"Core computing concepts",courseCredits:3,courseStatus:"active",offeringCode:"CS101-2026",offeringTitle:"Autumn cohort",academicTermId:"term-2026",organizationId:"faculty-science",offeringStatus:"active"});

test("accepts a fully scoped course-space projection",()=>{assert.equal(isLearningCourseSpace(course()),true);assert.equal(isLearningCourseSpaceList({items:[course()],limit:200}),true);});
test("accepts null descriptions and completed offerings",()=>{assert.equal(isLearningCourseSpace({...course(),courseDescription:null,offeringStatus:"completed"}),true);});
test("rejects malformed, unscoped or unexpected course-space fields",()=>{for(const value of [{...course(),tenantId:"tenant-b"},{...course(),courseOfferingId:1},{...course(),courseCredits:-1},{...course(),courseTitle:" "},{...course(),offeringStatus:"cancelled"},{...course(),extra:true},{...course(),courseStatus:"deleted"}])assert.equal(isLearningCourseSpace(value),false);});
test("rejects oversized or malformed course-space lists",()=>{assert.equal(isLearningCourseSpaceList({items:[],limit:200}),true);assert.equal(isLearningCourseSpaceList({items:[course()],limit:201}),false);assert.equal(isLearningCourseSpaceList({items:[{...course(),courseId:null}],limit:200}),false);assert.equal(isLearningCourseSpaceList({items:[course()],limit:200,tenantId:"tenant-b"}),false);});
