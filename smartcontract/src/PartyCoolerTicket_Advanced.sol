// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../lib/openzeppelin-contracts/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "../lib/openzeppelin-contracts/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "../lib/openzeppelin-contracts/contracts/access/Ownable.sol";
import "../lib/openzeppelin-contracts/contracts/utils/ReentrancyGuard.sol";
import "../lib/openzeppelin-contracts/contracts/utils/Counters.sol";

/// @title PartyCoolerTicket — ERC721 event ticketing (advanced)
/// @notice Payments, supply limits, organizer controls, refunds, reentrancy guard, gas savings
contract PartyCoolerTicket is ERC721Enumerable, ERC721URIStorage, Ownable, ReentrancyGuard {
    using Counters for Counters.Counter;

    Counters.Counter private _eventIds;
    Counters.Counter private _ticketIds;

    struct Event {
        uint256 id;
        string name;
    string description;
        string location;
        uint256 date;
        address organizer;
        uint256 price;
        uint256 maxTickets;
        uint256 minted;
        bool refundable;
        bool canceled;
    }

    struct Ticket {
        uint256 id;
        uint256 eventId;
        bool checkedIn;
    }

    mapping(uint256 => Event) public events;
    mapping(uint256 => Ticket) public tickets;
    mapping(address => uint256[]) private _userTickets;
    mapping(uint256 => mapping(address => bool)) public hasTicket;
    mapping(uint256 => uint256) public eventBalances;

    event EventCreated(uint256 indexed eventId, string name, address indexed organizer);
    event TicketMinted(address indexed user, uint256 indexed ticketId, uint256 indexed eventId);
    event TicketCheckedIn(uint256 indexed ticketId, uint256 indexed eventId, address indexed operator);
    event EventCanceled(uint256 indexed eventId);
    event TicketRefunded(address indexed user, uint256 indexed ticketId, uint256 indexed eventId);
    event OrganizerWithdraw(uint256 indexed eventId, uint256 amount);

    constructor() ERC721("PartyCoolerTicket", "PCT") {}

    modifier onlyOrganizer(uint256 eventId) {
        require(events[eventId].organizer == msg.sender, "Not event organizer");
        _;
    }

    modifier eventExists(uint256 eventId) {
        require(events[eventId].organizer != address(0), "Event does not exist");
        _;
    }

    function createEvent(
        string memory name,
        string memory description,
        string memory location,
        uint256 date,
        uint256 price,
        uint256 maxTickets,
        bool refundable
    ) public returns (uint256) {
        require(date > block.timestamp, "Event date must be in the future");
        _eventIds.increment();
        uint256 eventId = _eventIds.current();
        events[eventId] = Event({
            id: eventId,
            name: name,
            description: description,
            location: location,
            date: date,
            organizer: msg.sender,
            price: price,
            maxTickets: maxTickets,
            minted: 0,
            refundable: refundable,
            canceled: false
        });
        emit EventCreated(eventId, name, msg.sender);
        return eventId;
    }

    function cancelEvent(uint256 eventId) public eventExists(eventId) onlyOrganizer(eventId) {
        Event storage e = events[eventId];
        require(!e.canceled, "Already canceled");
        e.canceled = true;
        emit EventCanceled(eventId);
    }

    function setRefundable(uint256 eventId, bool refundable) public eventExists(eventId) onlyOrganizer(eventId) {
        events[eventId].refundable = refundable;
    }

    function mintTicket(uint256 eventId, string memory tokenURI) public payable nonReentrant eventExists(eventId) returns (uint256) {
        Event storage e = events[eventId];
        require(!e.canceled, "Event canceled");
        require(block.timestamp <= e.date, "Event already passed");
        require(!hasTicket[eventId][msg.sender], "Already registered for this event");
        if (e.maxTickets != 0) {
            require(e.minted < e.maxTickets, "Event sold out");
        }
        if (e.price > 0) {
            require(msg.value == e.price, "Incorrect payment");
            eventBalances[eventId] += msg.value;
        } else {
            require(msg.value == 0, "This event is free; do not send ETH");
        }
        _ticketIds.increment();
        uint256 ticketId = _ticketIds.current();
        _safeMint(msg.sender, ticketId);
        _setTokenURI(ticketId, tokenURI);
        tickets[ticketId] = Ticket({
            id: ticketId,
            eventId: eventId,
            checkedIn: false
        });
        _userTickets[msg.sender].push(ticketId);
        hasTicket[eventId][msg.sender] = true;
        e.minted++;
        emit TicketMinted(msg.sender, ticketId, eventId);
        return ticketId;
    }

    /// @notice Only event organizer can check in a ticket
    function checkIn(uint256 ticketId) public eventExists(tickets[ticketId].eventId) onlyOrganizer(tickets[ticketId].eventId) {
        require(_exists(ticketId), "Ticket does not exist");
        Ticket storage t = tickets[ticketId];
        Event storage e = events[t.eventId];
        require(!t.checkedIn, "Already checked in");
        require(!e.canceled, "Event canceled");
        t.checkedIn = true;
        emit TicketCheckedIn(ticketId, t.eventId, msg.sender);
    }

    function refundTicket(uint256 ticketId) public nonReentrant {
        require(_exists(ticketId), "Ticket does not exist");
        Ticket storage t = tickets[ticketId];
        Event storage e = events[t.eventId];
        require(e.refundable, "Event is not refundable");
        require(block.timestamp < e.date, "Event already occurred");
        address ownerAddr = ownerOf(ticketId);
        require(msg.sender == ownerAddr, "Not ticket owner");
        require(!t.checkedIn, "Already checked in; cannot refund");
        uint256 price = e.price;
        require(price > 0, "No payment to refund");
        require(eventBalances[t.eventId] >= price, "Insufficient contract balance for refund");
        hasTicket[t.eventId][ownerAddr] = false;
        t.checkedIn = true;
        _burn(ticketId);
        if (e.minted > 0) {
            e.minted -= 1;
        }
        eventBalances[t.eventId] -= price;
        (bool sent, ) = ownerAddr.call{value: price}("");
        require(sent, "Refund transfer failed");
        emit TicketRefunded(ownerAddr, ticketId, t.eventId);
    }

    function withdrawFunds(uint256 eventId) public nonReentrant eventExists(eventId) onlyOrganizer(eventId) {
        uint256 amount = eventBalances[eventId];
        require(amount > 0, "No funds to withdraw");
        eventBalances[eventId] = 0;
        (bool sent, ) = msg.sender.call{value: amount}("");
        require(sent, "Withdrawal failed");
        emit OrganizerWithdraw(eventId, amount);
    }

    function validateTicket(uint256 ticketId, uint256 eventId) public view returns (bool valid, bool checkedIn, address ownerAddr) {
        if (!_exists(ticketId)) return (false, false, address(0));
        Ticket memory t = tickets[ticketId];
        valid = (t.eventId == eventId && !_isBurned(ticketId));
        checkedIn = t.checkedIn;
        ownerAddr = ownerOf(ticketId);
    }

    function getEvent(uint256 eventId) public view eventExists(eventId) returns (Event memory) {
        return events[eventId];
    }

    function getTicket(uint256 ticketId) public view returns (Ticket memory) {
        require(_exists(ticketId), "Ticket does not exist");
        return tickets[ticketId];
    }

    function getUserTickets(address user) public view returns (uint256[] memory) {
        return _userTickets[user];
    }

    function _isBurned(uint256 tokenId) internal view returns (bool) {
        return !_exists(tokenId);
    }

    function _beforeTokenTransfer(address from, address to, uint256 tokenId, uint256 batchSize)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._beforeTokenTransfer(from, to, tokenId, batchSize);
    }

    function _burn(uint256 tokenId) internal override(ERC721, ERC721URIStorage) {
        super._burn(tokenId);
    }

    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }

    receive() external payable {
        revert("Direct payments not allowed");
    }

    fallback() external payable {
        revert("Fallback not allowed");
    }
}
