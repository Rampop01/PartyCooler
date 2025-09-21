// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/PartyCoolerTicket_Advanced.sol";

contract PartyCoolerTicketAdvancedTest is Test {
    PartyCoolerTicket ticketContract;
    address organizer = address(0x1);
    address attendee = address(0x2);
    string eventName = "Cool Party";
    string eventDesc = "Best party ever";
    string eventLoc = "NYC";
    uint256 eventDate = block.timestamp + 1 days;
    uint256 price = 1 ether;
    uint256 maxTickets = 100;
    bool refundable = true;
    string tokenURI = "ipfs://ticket-metadata";

    function setUp() public {
        ticketContract = new PartyCoolerTicket();
        vm.prank(organizer);
        ticketContract.createEvent(eventName, eventDesc, eventLoc, eventDate, price, maxTickets, refundable);
    }

    function testMintTicket() public {
        vm.deal(attendee, 2 ether);
        vm.prank(attendee);
        uint256 eventId = 1;
        uint256 ticketId = ticketContract.mintTicket{value: price}(eventId, tokenURI);
        (bool valid,,address owner) = ticketContract.validateTicket(ticketId, eventId);
        assertTrue(valid);
        assertEq(owner, attendee);
    }

    function testOrganizerCheckIn() public {
        vm.deal(attendee, 2 ether);
        vm.prank(attendee);
        uint256 eventId = 1;
        uint256 ticketId = ticketContract.mintTicket{value: price}(eventId, tokenURI);
        vm.prank(organizer);
        ticketContract.checkIn(ticketId);
        (,bool checkedIn,) = ticketContract.validateTicket(ticketId, eventId);
        assertTrue(checkedIn);
    }

    function testRefundTicket() public {
        vm.deal(attendee, 2 ether);
        vm.prank(attendee);
        uint256 eventId = 1;
        uint256 ticketId = ticketContract.mintTicket{value: price}(eventId, tokenURI);
        vm.prank(attendee);
        ticketContract.refundTicket(ticketId);
        (bool valid,,) = ticketContract.validateTicket(ticketId, eventId);
        assertTrue(!valid);
    }

    function testWithdrawFunds() public {
        vm.deal(attendee, 2 ether);
        vm.prank(attendee);
        uint256 eventId = 1;
        ticketContract.mintTicket{value: price}(eventId, tokenURI);
    uint256 beforeBalance = organizer.balance;
    vm.prank(organizer);
    ticketContract.withdrawFunds(eventId);
    uint256 afterBalance = organizer.balance;
    assertTrue(afterBalance > beforeBalance);
    }
}
